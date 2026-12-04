import websocket from "@fastify/websocket";
import { safeParseEventEnvelope, type EventEnvelope } from "@agent-office/protocol";
import Fastify, { type FastifyInstance } from "fastify";
import { z } from "zod";
import { AuthService } from "./auth/authService.js";
import type { ServerConfig } from "./config.js";
import { createDbConnection, type DbConnection } from "./db/client.js";
import {
  InMemoryOfficeStore,
  PostgresOfficeStore,
  type OfficeStore,
} from "./db/eventStore.js";
import { MemoryStore } from "./db/memoryStore.js";
import { MockEventRunner } from "./mock/runner.js";
import { registerRateLimiting } from "./middleware/rateLimit.js";
import { createInMemoryPubSub, createRedisPubSub, type EventPubSub } from "./queue/pubsub.js";
import { createTaskOrchestrator, type TaskOrchestrator } from "./queue/taskQueue.js";
import { registerApprovalRoutes } from "./routes/approvals.js";
import { registerAuthRoutes } from "./routes/auth.js";
import { registerTaskRoutes } from "./routes/tasks.js";

interface WsClient {
  readyState: number;
  OPEN: number;
  send: (data: string) => void;
}

export interface AppServer {
  fastify: FastifyInstance;
  mockRunner: MockEventRunner | null;
  store: OfficeStore;
  orchestrator: TaskOrchestrator;
  closeAll: () => Promise<void>;
}

const WsQuerySchema = z.object({
  lastSeq: z.coerce.number().int().nonnegative().optional(),
});

export async function buildServer(config: ServerConfig): Promise<AppServer> {
  const fastify = Fastify({ logger: true });
  await fastify.register(websocket);
  registerRateLimiting(fastify);

  const clients = new Set<WsClient>();
  let dbConn: DbConnection | null = null;
  const pubsub: EventPubSub = config.mockMode
    ? createInMemoryPubSub()
    : createRedisPubSub(config.redisUrl);

  const store: OfficeStore = config.mockMode
    ? new InMemoryOfficeStore((env) => pubsub.publish(env))
    : (() => {
        dbConn = createDbConnection(config.databaseUrl);
        return new PostgresOfficeStore(dbConn.db, (env) => pubsub.publish(env));
      })();

  const memoryStore = new MemoryStore(
    dbConn ? (dbConn as DbConnection).db : null,
    config.mockMode ? "" : config.geminiApiKey,
  );
  const orchestrator = createTaskOrchestrator(config, store, memoryStore);
  const authService = new AuthService(config.authSecret, true);
  const mockRunner = config.mockMode ? new MockEventRunner() : null;

  const broadcast = (envelope: EventEnvelope): void => {
    const payload = JSON.stringify(envelope);
    for (const client of clients) {
      if (client.readyState === client.OPEN) {
        client.send(payload);
      }
    }
  };

  const unsubPubSub = pubsub.subscribe(broadcast);
  if (mockRunner) {
    mockRunner.subscribe(broadcast);
  }

  fastify.get("/health", () => {
    return {
      status: "ok",
      mockMode: config.mockMode,
      model: config.mockMode ? "mock" : config.geminiModel,
      uptimeSec: Math.floor(process.uptime()),
    };
  });

  registerAuthRoutes(fastify, authService);

  const PROTECTED_PREFIXES = ["/tasks", "/agents", "/approvals", "/workspace"];
  fastify.addHook("onRequest", async (request, reply) => {
    const pathOnly = request.url.split("?")[0] ?? request.url;
    if (!PROTECTED_PREFIXES.some((prefix) => pathOnly === prefix || pathOnly.startsWith(`${prefix}/`))) {
      return;
    }
    const header = request.headers.authorization;
    const token = header?.startsWith("Bearer ") ? header.slice(7) : "";
    const user = token ? authService.verifyToken(token) : null;
    if (!user) {
      return reply.code(401).send({ error: "Chưa đăng nhập hoặc phiên đã hết hạn" });
    }
  });

  registerTaskRoutes(fastify, config, store, orchestrator);
  registerApprovalRoutes(fastify);

  fastify.get("/ws", { websocket: true }, (socket, request) => {
    clients.add(socket);
    fastify.log.info({ clientCount: clients.size }, "WebSocket client connected");

    const parsedQuery = WsQuerySchema.safeParse(request.query);
    const lastSeq = parsedQuery.success ? parsedQuery.data.lastSeq : undefined;
    if (lastSeq !== undefined) {
      void store.getEventsSince(lastSeq).then((missed) => {
        for (const envelope of missed) {
          if (socket.readyState === socket.OPEN) {
            socket.send(JSON.stringify(envelope));
          }
        }
      });
    } else if (mockRunner) {
      socket.send(JSON.stringify(mockRunner.emitNext()));
    }

    socket.on("message", (raw: Buffer | ArrayBuffer | Buffer[]) => {
      try {
        const text = typeof raw === "string" ? raw : Buffer.from(raw as Buffer).toString("utf8");
        const parsedJson: unknown = JSON.parse(text);
        const validation = safeParseEventEnvelope(parsedJson);
        if (!validation.success) {
          fastify.log.warn(
            { issues: validation.error.issues },
            "Rejected invalid WebSocket message",
          );
          return;
        }
        fastify.log.debug(
          { type: validation.data.event.type },
          "Ignored client-originated WebSocket event (server is source of truth)",
        );
      } catch {
        fastify.log.warn("Rejected non-JSON WebSocket message");
      }
    });

    socket.on("close", () => {
      clients.delete(socket);
      fastify.log.info({ clientCount: clients.size }, "WebSocket client disconnected");
    });

    socket.on("error", (err: Error) => {
      clients.delete(socket);
      fastify.log.warn({ err: err.message }, "WebSocket socket error");
    });
  });

  const closeAll = async (): Promise<void> => {
    unsubPubSub();
    mockRunner?.stop();
    await orchestrator.close();
    await pubsub.close();
    if (dbConn) {
      await dbConn.close();
    }
    await fastify.close();
  };

  return { fastify, mockRunner, store, orchestrator, closeAll };
}
