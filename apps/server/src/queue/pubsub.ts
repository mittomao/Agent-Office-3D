import { safeParseEventEnvelope, type EventEnvelope } from "@agent-office/protocol";
import { Redis } from "ioredis";

const CHANNEL = "office:events";

export type PubSubHandler = (envelope: EventEnvelope, ownerUserId?: string) => void;

export interface EventPubSub {
  publish: (envelope: EventEnvelope, ownerUserId?: string) => Promise<void>;
  subscribe: (handler: PubSubHandler) => () => void;
  ping: () => Promise<boolean>;
  close: () => Promise<void>;
}

export function createInMemoryPubSub(): EventPubSub {
  const listeners = new Set<PubSubHandler>();
  return {
    publish: (envelope, ownerUserId) => {
      for (const listener of listeners) {
        listener(envelope, ownerUserId);
      }
      return Promise.resolve();
    },
    subscribe: (handler) => {
      listeners.add(handler);
      return () => {
        listeners.delete(handler);
      };
    },
    ping: () => Promise.resolve(true),
    close: () => Promise.resolve(),
  };
}

export function createRedisPubSub(redisUrl: string): EventPubSub {
  const pub = new Redis(redisUrl, { maxRetriesPerRequest: null });
  const sub = new Redis(redisUrl, { maxRetriesPerRequest: null });
  pub.on("error", (err: Error) => {
    console.error("[redis-pub] error:", err.message);
  });
  sub.on("error", (err: Error) => {
    console.error("[redis-sub] error:", err.message);
  });
  const listeners = new Set<PubSubHandler>();

  void sub.subscribe(CHANNEL);
  sub.on("message", (_channel, message) => {
    try {
      const raw: unknown = JSON.parse(message);
      const record = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : null;
      const candidateEnvelope = record && "envelope" in record ? record.envelope : raw;
      const ownerUserId =
        record && typeof record.ownerUserId === "string" ? record.ownerUserId : undefined;
      const parsed = safeParseEventEnvelope(candidateEnvelope);
      if (!parsed.success) return;
      for (const listener of listeners) {
        listener(parsed.data, ownerUserId);
      }
    } catch {
      // Ignore malformed pubsub payload
    }
  });

  return {
    publish: async (envelope, ownerUserId) => {
      await pub.publish(CHANNEL, JSON.stringify({ envelope, ownerUserId }));
    },
    subscribe: (handler) => {
      listeners.add(handler);
      return () => {
        listeners.delete(handler);
      };
    },
    ping: async () => {
      try {
        await pub.ping();
        return true;
      } catch {
        return false;
      }
    },
    close: async () => {
      await sub.quit();
      await pub.quit();
    },
  };
}
