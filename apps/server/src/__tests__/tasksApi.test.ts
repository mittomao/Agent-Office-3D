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

  it("retries a failed task and rejects retrying non-failed or missing tasks", async () => {
    const config = loadConfig({ MOCK: "1" });
    const app = await buildServer(config);

    const createRes = await app.fastify.inject({
      method: "POST",
      url: "/tasks",
      payload: { title: "Tác vụ cần thử lại" },
    });
    expect(createRes.statusCode).toBe(201);
    const { task } = createRes.json<{ task: { id: string } }>();

    // Wait briefly for mock pipeline to finish ("done")
    await new Promise((resolve) => setTimeout(resolve, 30));

    const notFailedRes = await app.fastify.inject({
      method: "POST",
      url: `/tasks/${task.id}/retry`,
    });
    expect(notFailedRes.statusCode).toBe(400);

    // Mark task as failed in store, then retry with extraTokens
    await app.store.updateTask(task.id, { status: "failed", tokensUsed: 30_500 });
    const retryRes = await app.fastify.inject({
      method: "POST",
      url: `/tasks/${task.id}/retry`,
      payload: { extraTokens: 20_000 },
    });
    expect(retryRes.statusCode).toBe(200);
    const retryBody = retryRes.json<{
      ok: boolean;
      task: { status: string; tokensUsed: number; tokenBudget: number };
    }>();
    expect(retryBody.ok).toBe(true);
    expect(retryBody.task.status).toBe("todo");
    expect(retryBody.task.tokensUsed).toBe(30_500);
    expect(retryBody.task.tokenBudget).toBe(60_000);

    const missingRes = await app.fastify.inject({
      method: "POST",
      url: "/tasks/non-existent-id/retry",
    });
    expect(missingRes.statusCode).toBe(404);

    // Wait briefly for mock pipeline to finish, then delete task
    await new Promise((resolve) => setTimeout(resolve, 30));
    const deleteRes = await app.fastify.inject({
      method: "DELETE",
      url: `/tasks/${task.id}`,
    });
    expect(deleteRes.statusCode).toBe(200);

    const deleteMissingRes = await app.fastify.inject({
      method: "DELETE",
      url: `/tasks/${task.id}`,
    });
    expect(deleteMissingRes.statusCode).toBe(404);

    await app.closeAll();
  });
});
