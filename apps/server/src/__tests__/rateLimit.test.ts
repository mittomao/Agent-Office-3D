import { describe, expect, it } from "vitest";
import { createRateLimiter } from "../middleware/rateLimit.js";

describe("rateLimit", () => {
  it("allows requests within quota and blocks with retryAfterSec when exceeded", () => {
    const limiter = createRateLimiter({ max: 2, windowMs: 10_000 });
    expect(limiter.check("1.2.3.4", "POST", "/auth/login", 1000)).toEqual({
      allowed: true,
      retryAfterSec: 0,
    });
    expect(limiter.check("1.2.3.4", "POST", "/auth/login", 2000)).toEqual({
      allowed: true,
      retryAfterSec: 0,
    });

    const blocked = limiter.check("1.2.3.4", "POST", "/auth/login", 3000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBe(8);

    // Window resets after windowMs
    expect(limiter.check("1.2.3.4", "POST", "/auth/login", 11_001)).toEqual({
      allowed: true,
      retryAfterSec: 0,
    });
  });
});
