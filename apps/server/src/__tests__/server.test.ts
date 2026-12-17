import { EventEnvelopeSchema } from "@agent-office/protocol";
import { describe, expect, it } from "vitest";
import { buildServer } from "../app.js";
import { loadConfig } from "../config.js";
import { MockEventRunner } from "../mock/runner.js";

describe("apps/server", () => {
  it("responds with health status", async () => {
    const app = await buildServer(loadConfig({ PORT: "3001", HOST: "127.0.0.1", MOCK: "1" }));

    const response = await app.fastify.inject({
      method: "GET",
      url: "/health",
    });

    expect(response.statusCode).toBe(200);
    const body = response.json<{
      status: string;
      mockMode: boolean;
      uptimeSec: number;
      services: { database: string; redis: string };
    }>();
    expect(body.status).toBe("ok");
    expect(body.mockMode).toBe(true);
    expect(typeof body.uptimeSec).toBe("number");
    expect(body.services).toEqual({ database: "mock", redis: "mock" });

    await app.closeAll();
  });

  it("emits valid protocol envelopes in sequence from MockEventRunner", () => {
    const runner = new MockEventRunner({ minDelayMs: 2000, maxDelayMs: 4000 });
    const received: number[] = [];

    runner.subscribe((envelope) => {
      const parsed = EventEnvelopeSchema.parse(envelope);
      received.push(parsed.seq);
    });

    const first = runner.emitNext();
    const second = runner.emitNext();

    expect(first.seq).toBe(1);
    expect(second.seq).toBe(2);
    expect(received).toEqual([1, 2]);
  });
});
