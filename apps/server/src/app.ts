import websocket from "@fastify/websocket";
import { safeParseEventEnvelope, type EventEnvelope } from "@agent-office/protocol";
import Fastify, { type FastifyInstance } from "fastify";
import { z } from "zod";
import { AuthService, type PublicUser } from "./auth/authService.js";
import { ModelResolver } from "./agents/modelResolver.js";
import type { ServerConfig } from "./config.js";
import {
  createDbConnection,
  ensureUserIsolationSchema,
  type DbConnection,
} from "./db/client.js";

declare module "fastify" {
  interface FastifyRequest {
    authUser?: PublicUser;
  }
}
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
import { closeSharedBrowser } from "./tools/browserTester.js";

interface WsClient {
  readyState: number;
  OPEN: number;
  send: (data: string) => void;
  close: (code?: number, reason?: string) => void;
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
  token: z.string().optional(),
});

export async function buildServer(config: ServerConfig): Promise<AppServer> {
  const fastify = Fastify({ logger: true });
  await fastify.register(websocket);
  registerRateLimiting(fastify);

  const clients = new Map<WsClient, string>();
  let dbConn: DbConnection | null = null;
  const pubsub: EventPubSub = config.mockMode
    ? createInMemoryPubSub()
    : createRedisPubSub(config.redisUrl);

  let store: OfficeStore;
  if (config.mockMode) {
    store = new InMemoryOfficeStore((env, ownerUserId) => pubsub.publish(env, ownerUserId));
  } else {
    dbConn = createDbConnection(config.databaseUrl);
    await ensureUserIsolationSchema(dbConn.pool);
    store = new PostgresOfficeStore(dbConn.db, (env, ownerUserId) => pubsub.publish(env, ownerUserId));
  }

  const memoryStore = new MemoryStore(
    dbConn ? dbConn.db : null,
    config.mockMode ? "" : config.geminiApiKey,
  );
  const modelResolver = new ModelResolver(config.geminiApiKey, config.geminiModel, config.mockMode);
  if (!config.mockMode && config.geminiApiKey) {
    void modelResolver.discover();
  }
  const orchestrator = createTaskOrchestrator(config, store, memoryStore, modelResolver);
  const authService = new AuthService(config.authSecret, true, dbConn ? dbConn.db : undefined);
  await authService.init();
  const mockRunner = config.mockMode ? new MockEventRunner() : null;

  const broadcast = (envelope: EventEnvelope, ownerUserId?: string): void => {
    const payload = JSON.stringify(envelope);
    for (const [client, clientUserId] of clients.entries()) {
      if (ownerUserId && clientUserId !== ownerUserId) {
        continue;
      }
      if (client.readyState === client.OPEN) {
        client.send(payload);
      }
    }
  };

  const unsubPubSub = pubsub.subscribe(broadcast);
  if (mockRunner) {
    mockRunner.subscribe(broadcast);
  }

  fastify.get("/health", async (_request, reply) => {
    if (config.mockMode) {
      return {
        status: "ok",
        mockMode: true,
        model: "mock",
        uptimeSec: Math.floor(process.uptime()),
        services: {
          database: "mock",
          redis: "mock",
        },
      };
    }

    let dbStatus: "ok" | "error" = "ok";
    if (dbConn) {
      try {
        await dbConn.pool.query("SELECT 1");
      } catch {
        dbStatus = "error";
      }
    }

    const redisOk = await pubsub.ping();
    const redisStatus: "ok" | "error" = redisOk ? "ok" : "error";
    const healthy = dbStatus === "ok" && redisStatus === "ok";

    return reply.code(healthy ? 200 : 503).send({
      status: healthy ? "ok" : "degraded",
      mockMode: false,
      model: config.geminiModel,
      uptimeSec: Math.floor(process.uptime()),
      services: {
        database: dbStatus,
        redis: redisStatus,
      },
    });
  });

  registerAuthRoutes(fastify, authService);

  const PROTECTED_PREFIXES = ["/tasks", "/agents", "/approvals", "/workspace", "/metrics"];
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
    request.authUser = user;
  });

  registerTaskRoutes(fastify, config, store, orchestrator, modelResolver);
  registerApprovalRoutes(fastify);

  fastify.get("/ws", { websocket: true }, (socket, request) => {
    const parsedQuery = WsQuerySchema.safeParse(request.query);
    const header = request.headers.authorization;
    const headerToken = header?.startsWith("Bearer ") ? header.slice(7) : "";
    const queryToken = parsedQuery.success ? (parsedQuery.data.token ?? "") : "";
    const token = queryToken || headerToken;
    const user = token ? authService.verifyToken(token) : null;

    if (!user) {
      socket.close(4401, "Unauthorized");
      return;
    }

    clients.set(socket, user.id);
    fastify.log.info({ clientCount: clients.size, userId: user.id }, "WebSocket client connected");

    const lastSeq = parsedQuery.success ? parsedQuery.data.lastSeq : undefined;
    if (lastSeq !== undefined) {
      void store.getEventsSince(lastSeq, 500, user.id).then((missed) => {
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
    await closeSharedBrowser();
    await pubsub.close();
    if (dbConn) {
      await dbConn.close();
    }
    await fastify.close();
  };

  return { fastify, mockRunner, store, orchestrator, closeAll };
}
