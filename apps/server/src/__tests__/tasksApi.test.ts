import { describe, expect, it } from "vitest";
import { buildServer } from "../app.js";
import { loadConfig } from "../config.js";

describe("tasks & agents REST API (mock mode)", () => {
  it("creates a task, lists tasks, fetches events, and returns agents", async () => {
    const config = loadConfig({ MOCK: "1" });
    const app = await buildServer(config);

    const agentsRes = await app.fastify.inject({ method: "GET", url: "/agents" });
    expect(agentsRes.statusCode).toBe(200);
    const agentsBody = agentsRes.json<{ agents: { id: string }[] }>();
    expect(agentsBody.agents).toHaveLength(5);

    const createRes = await app.fastify.inject({
      method: "POST",
      url: "/tasks",
      payload: { title: "Kiểm thử API tạo tác vụ", priority: "important" },
    });
    expect(createRes.statusCode).toBe(201);
    const created = createRes.json<{ task: { id: string; title: string; priority: string } }>();
    expect(created.task.title).toBe("Kiểm thử API tạo tác vụ");
    expect(created.task.priority).toBe("important");

    const listRes = await app.fastify.inject({ method: "GET", url: "/tasks" });
    expect(listRes.statusCode).toBe(200);
    const listBody = listRes.json<{ tasks: { id: string }[] }>();
    expect(listBody.tasks.some((t) => t.id === created.task.id)).toBe(true);

    const eventsRes = await app.fastify.inject({
      method: "GET",
      url: `/tasks/${created.task.id}/events`,
    });
    expect(eventsRes.statusCode).toBe(200);
    const eventsBody = eventsRes.json<{ events: { seq: number }[] }>();
    expect(eventsBody.events.length).toBeGreaterThanOrEqual(1);

    await app.closeAll();
  });

  it("rejects empty task title with 400", async () => {
    const config = loadConfig({ MOCK: "1" });
    const app = await buildServer(config);

    const badRes = await app.fastify.inject({
      method: "POST",
      url: "/tasks",
      payload: { title: "   " },
    });
    expect(badRes.statusCode).toBe(400);

    await app.closeAll();
  });
});
