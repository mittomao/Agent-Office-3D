import { safeParseEventEnvelope, type EventEnvelope } from "@agent-office/protocol";
import { Redis } from "ioredis";

const CHANNEL = "office:events";

export interface EventPubSub {
  publish: (envelope: EventEnvelope) => Promise<void>;
  subscribe: (handler: (envelope: EventEnvelope) => void) => () => void;
  close: () => Promise<void>;
}

export function createInMemoryPubSub(): EventPubSub {
  const listeners = new Set<(envelope: EventEnvelope) => void>();
  return {
    publish: (envelope) => {
      for (const listener of listeners) {
        listener(envelope);
      }
      return Promise.resolve();
    },
    subscribe: (handler) => {
      listeners.add(handler);
      return () => {
        listeners.delete(handler);
      };
    },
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
  const listeners = new Set<(envelope: EventEnvelope) => void>();

  void sub.subscribe(CHANNEL);
  sub.on("message", (_channel, message) => {
    try {
      const parsed = safeParseEventEnvelope(JSON.parse(message) as unknown);
      if (!parsed.success) return;
      for (const listener of listeners) {
        listener(parsed.data);
      }
    } catch {
      // Ignore malformed pubsub payload
    }
  });

  return {
    publish: async (envelope) => {
      await pub.publish(CHANNEL, JSON.stringify(envelope));
    },
    subscribe: (handler) => {
      listeners.add(handler);
      return () => {
        listeners.delete(handler);
      };
    },
    close: async () => {
      await sub.quit();
      await pub.quit();
    },
  };
}
