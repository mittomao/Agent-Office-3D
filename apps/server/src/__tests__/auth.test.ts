import { describe, expect, it } from "vitest";
import { buildServer } from "../app.js";
import { loadConfig } from "../config.js";

describe("auth routes", () => {
  it("registers, logs in, and verifies token via /auth/me", async () => {
    const app = await buildServer(loadConfig({ MOCK: "1" }));

    const regRes = await app.fastify.inject({
      method: "POST",
      url: "/auth/register",
      payload: {
        email: "alice@example.com",
        password: "password123",
        name: "Alice",
      },
    });
    expect(regRes.statusCode).toBe(201);
    const regBody = regRes.json<{ user: { email: string }; token: string }>();
    expect(regBody.user.email).toBe("alice@example.com");

    const meRes = await app.fastify.inject({
      method: "GET",
      url: "/auth/me",
      headers: { authorization: `Bearer ${regBody.token}` },
    });
    expect(meRes.statusCode).toBe(200);
    expect(meRes.json<{ user: { name: string } }>().user.name).toBe("Alice");

    const badLogin = await app.fastify.inject({
      method: "POST",
      url: "/auth/login",
      payload: { email: "alice@example.com", password: "wrong" },
    });
    expect(badLogin.statusCode).toBe(401);

    await app.closeAll();
  });
});
