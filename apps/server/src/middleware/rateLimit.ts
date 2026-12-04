import type { FastifyInstance } from "fastify";

interface Bucket {
  count: number;
  resetAt: number;
}

export interface RateLimitRule {
  max: number;
  windowMs: number;
}

const DEFAULT_RULE: RateLimitRule = { max: 180, windowMs: 60_000 };

function resolveRule(method: string, url: string): { bucketGroup: string; rule: RateLimitRule } {
  const pathOnly = url.split("?")[0] ?? url;
  if (method === "POST" && (pathOnly === "/auth/login" || pathOnly === "/auth/register")) {
    return { bucketGroup: "auth", rule: { max: 15, windowMs: 60_000 } };
  }
  if (method === "POST" && (pathOnly === "/tasks" || pathOnly.startsWith("/approvals/"))) {
    return { bucketGroup: "mutate", rule: { max: 30, windowMs: 60_000 } };
  }
  return { bucketGroup: "default", rule: DEFAULT_RULE };
}

export function createRateLimiter(overrideRule?: RateLimitRule) {
  const buckets = new Map<string, Bucket>();

  return {
    check(ip: string, method: string, url: string, now = Date.now()): {
      allowed: boolean;
      retryAfterSec: number;
    } {
      const resolved = overrideRule
        ? { bucketGroup: "custom", rule: overrideRule }
        : resolveRule(method, url);
      const key = `${ip}:${resolved.bucketGroup}`;
      const existing = buckets.get(key);

      if (!existing || now >= existing.resetAt) {
        buckets.set(key, { count: 1, resetAt: now + resolved.rule.windowMs });
        return { allowed: true, retryAfterSec: 0 };
      }

      if (existing.count >= resolved.rule.max) {
        const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
        return { allowed: false, retryAfterSec };
      }

      existing.count += 1;
      return { allowed: true, retryAfterSec: 0 };
    },
  };
}

export function registerRateLimiting(fastify: FastifyInstance): void {
  const limiter = createRateLimiter();

  fastify.addHook("onRequest", async (request, reply) => {
    const pathOnly = request.url.split("?")[0] ?? request.url;
    if (pathOnly === "/health" || pathOnly === "/ws") return;

    const result = limiter.check(request.ip || "127.0.0.1", request.method, request.url);
    if (!result.allowed) {
      reply.header("Retry-After", String(result.retryAfterSec));
      return reply.code(429).send({
        error: "Quá nhiều yêu cầu, vui lòng thử lại sau ít giây.",
        retryAfterSec: result.retryAfterSec,
      });
    }
  });
}
