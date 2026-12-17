import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildServer } from "../app.js";
import { loadConfig } from "../config.js";

async function getAuthHeaders(app: Awaited<ReturnType<typeof buildServer>>): Promise<Record<string, string>> {
  const res = await app.fastify.inject({
    method: "POST",
    url: "/auth/register",
    payload: { email: "test@office.local", password: "password123", name: "Tester" },
  });
  const { token } = res.json<{ token: string }>();
  return { authorization: `Bearer ${token}` };
}

describe("tasks & agents REST API (mock mode)", () => {
  it("rejects unauthenticated requests to protected endpoints with 401", async () => {
    const config = loadConfig({ MOCK: "1" });
    const app = await buildServer(config);

    const tasksRes = await app.fastify.inject({ method: "GET", url: "/tasks" });
    expect(tasksRes.statusCode).toBe(401);

    const agentsRes = await app.fastify.inject({ method: "GET", url: "/agents" });
    expect(agentsRes.statusCode).toBe(401);

    const metricsRes = await app.fastify.inject({ method: "GET", url: "/metrics/agents" });
    expect(metricsRes.statusCode).toBe(401);

    await app.closeAll();
  });

  it("creates a task, lists tasks, fetches events, and returns agents", async () => {
    const config = loadConfig({ MOCK: "1" });
    const app = await buildServer(config);
    const headers = await getAuthHeaders(app);

    const agentsRes = await app.fastify.inject({ method: "GET", url: "/agents", headers });
    expect(agentsRes.statusCode).toBe(200);
    const agentsBody = agentsRes.json<{ agents: { id: string }[] }>();
    expect(agentsBody.agents).toHaveLength(6);
    expect(agentsBody.agents.some((a) => a.id === "tester")).toBe(true);

    const createRes = await app.fastify.inject({
      method: "POST",
      url: "/tasks",
      headers,
      payload: { title: "Kiểm thử API tạo tác vụ", priority: "important" },
    });
    expect(createRes.statusCode).toBe(201);
    const created = createRes.json<{ task: { id: string; title: string; priority: string } }>();
    expect(created.task.title).toBe("Kiểm thử API tạo tác vụ");
    expect(created.task.priority).toBe("important");

    const listRes = await app.fastify.inject({ method: "GET", url: "/tasks", headers });
    expect(listRes.statusCode).toBe(200);
    const listBody = listRes.json<{ tasks: { id: string }[] }>();
    expect(listBody.tasks.some((t) => t.id === created.task.id)).toBe(true);

    const eventsRes = await app.fastify.inject({
      method: "GET",
      url: `/tasks/${created.task.id}/events`,
      headers,
    });
    expect(eventsRes.statusCode).toBe(200);
    const eventsBody = eventsRes.json<{ events: { seq: number }[] }>();
    expect(eventsBody.events.length).toBeGreaterThanOrEqual(1);

    await app.closeAll();
  });

  it("rejects empty task title with 400", async () => {
    const config = loadConfig({ MOCK: "1" });
    const app = await buildServer(config);
    const headers = await getAuthHeaders(app);

    const badRes = await app.fastify.inject({
      method: "POST",
      url: "/tasks",
      headers,
      payload: { title: "   " },
    });
    expect(badRes.statusCode).toBe(400);

    await app.closeAll();
  });

  it("retries a failed task and rejects retrying non-failed or missing tasks", async () => {
    const config = loadConfig({ MOCK: "1" });
    const app = await buildServer(config);
    const headers = await getAuthHeaders(app);

    const createRes = await app.fastify.inject({
      method: "POST",
      url: "/tasks",
      headers,
      payload: { title: "Tác vụ cần thử lại" },
    });
    expect(createRes.statusCode).toBe(201);
    const { task } = createRes.json<{ task: { id: string } }>();

    // Wait briefly for mock pipeline to finish ("done")
    await new Promise((resolve) => setTimeout(resolve, 30));

    const followUpRes = await app.fastify.inject({
      method: "POST",
      url: `/tasks/${task.id}/followup`,
      headers,
      payload: { instruction: "Đổi màu nút sang xanh lá" },
    });
    expect(followUpRes.statusCode).toBe(200);
    const followUpBody = followUpRes.json<{ ok: boolean; task: { assigneeId: string } }>();
    expect(followUpBody.ok).toBe(true);
    expect(followUpBody.task.assigneeId).toBe("coder");

    // Wait briefly for mock follow-up pipeline to finish ("done")
    await new Promise((resolve) => setTimeout(resolve, 30));

    const notFailedRes = await app.fastify.inject({
      method: "POST",
      url: `/tasks/${task.id}/retry`,
      headers,
    });
    expect(notFailedRes.statusCode).toBe(400);

    // Mark task as failed in store, then retry with extraTokens
    await app.store.updateTask(task.id, { status: "failed", tokensUsed: 30_500 });
    const retryRes = await app.fastify.inject({
      method: "POST",
      url: `/tasks/${task.id}/retry`,
      headers,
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
      headers,
    });
    expect(missingRes.statusCode).toBe(404);

    // Wait briefly for mock pipeline to finish, then delete task
    await new Promise((resolve) => setTimeout(resolve, 30));
    const deleteRes = await app.fastify.inject({
      method: "DELETE",
      url: `/tasks/${task.id}`,
      headers,
    });
    expect(deleteRes.statusCode).toBe(200);

    const deleteMissingRes = await app.fastify.inject({
      method: "DELETE",
      url: `/tasks/${task.id}`,
      headers,
    });
    expect(deleteMissingRes.statusCode).toBe(404);

    await app.closeAll();
  });

  it("isolates tasks by userId so another account cannot see or delete them", async () => {
    const config = loadConfig({ MOCK: "1" });
    const app = await buildServer(config);
    const userAHeaders = await getAuthHeaders(app);

    const createRes = await app.fastify.inject({
      method: "POST",
      url: "/tasks",
      headers: userAHeaders,
      payload: { title: "Task riêng của User A" },
    });
    expect(createRes.statusCode).toBe(201);
    const { task } = createRes.json<{ task: { id: string } }>();

    const userBReg = await app.fastify.inject({
      method: "POST",
      url: "/auth/register",
      payload: { email: "userb@office.local", password: "password123", name: "User B" },
    });
    const userBHeaders = {
      authorization: `Bearer ${userBReg.json<{ token: string }>().token}`,
    };

    const userBList = await app.fastify.inject({
      method: "GET",
      url: "/tasks",
      headers: userBHeaders,
    });
    expect(userBList.statusCode).toBe(200);
    expect(userBList.json<{ tasks: unknown[] }>().tasks).toHaveLength(0);

    const userBDelete = await app.fastify.inject({
      method: "DELETE",
      url: `/tasks/${task.id}`,
      headers: userBHeaders,
    });
    expect(userBDelete.statusCode).toBe(404);

    // Wait briefly for User A's mock task to record metrics, then verify User B sees 0 turns
    await new Promise((resolve) => setTimeout(resolve, 30));
    const userAMetrics = await app.fastify.inject({
      method: "GET",
      url: "/metrics/agents",
      headers: userAHeaders,
    });
    expect(userAMetrics.statusCode).toBe(200);
    expect(userAMetrics.json<{ totalTurns: number }>().totalTurns).toBeGreaterThan(0);

    const userBMetrics = await app.fastify.inject({
      method: "GET",
      url: "/metrics/agents",
      headers: userBHeaders,
    });
    expect(userBMetrics.statusCode).toBe(200);
    expect(userBMetrics.json<{ totalTurns: number }>().totalTurns).toBe(0);

    // Verify getEventsSince isolates WebSocket catch-up events by userId
    const userBId = userBReg.json<{ user: { id: string } }>().user.id;
    const userBEvents = await app.store.getEventsSince(0, 500, userBId);
    expect(userBEvents).toHaveLength(0);

    await app.closeAll();
  });

  it("uploads and updates workspace files via PUT /workspace/file while blocking traversal and oversized files", async () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "agent-office-put-"));
    try {
      const config = loadConfig({ MOCK: "1", WORKSPACE_ROOT: tmpRoot });
      const app = await buildServer(config);
      const headers = await getAuthHeaders(app);

      const putRes = await app.fastify.inject({
        method: "PUT",
        url: "/workspace/file",
        headers,
        payload: {
          path: "Spa/tai-lieu/bang-gia.csv",
          content: "Dich vu,Gia\nMassage,300000",
        },
      });
      expect(putRes.statusCode).toBe(200);
      expect(putRes.json<{ ok: boolean; path: string }>().path).toBe("Spa/tai-lieu/bang-gia.csv");

      const readRes = await app.fastify.inject({
        method: "GET",
        url: "/workspace/file?path=Spa/tai-lieu/bang-gia.csv",
        headers,
      });
      expect(readRes.statusCode).toBe(200);
      expect(readRes.json<{ content: string }>().content).toContain("Massage,300000");

      const traversalRes = await app.fastify.inject({
        method: "PUT",
        url: "/workspace/file",
        headers,
        payload: { path: "../../etc/passwd", content: "bad" },
      });
      expect(traversalRes.statusCode).toBe(403);

      const oversizedRes = await app.fastify.inject({
        method: "PUT",
        url: "/workspace/file",
        headers,
        payload: { path: "big.txt", content: "a".repeat(600_000) },
      });
      expect(oversizedRes.statusCode).toBe(413);

      await app.closeAll();
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it("supports large token budgets up to 2M and retrying with 0 extraTokens for non-token failures", async () => {
    const config = loadConfig({ MOCK: "1" });
    const app = await buildServer(config);
    const headers = await getAuthHeaders(app);

    const createRes = await app.fastify.inject({
      method: "POST",
      url: "/tasks",
      headers,
      payload: { title: "Dự án lớn 500K token", tokenBudget: 500_000 },
    });
    expect(createRes.statusCode).toBe(201);
    const { task } = createRes.json<{ task: { id: string; tokenBudget: number } }>();
    expect(task.tokenBudget).toBe(500_000);

    const overCapRes = await app.fastify.inject({
      method: "POST",
      url: "/tasks",
      headers,
      payload: { title: "Vượt giới hạn 2M", tokenBudget: 2_500_000 },
    });
    expect(overCapRes.statusCode).toBe(400);

    await new Promise((resolve) => setTimeout(resolve, 30));

    // Simulate a non-token failure (e.g., network/timeout) while plenty of budget remains
    await app.store.updateTask(task.id, { status: "failed", tokensUsed: 12_000 });
    const retryZeroRes = await app.fastify.inject({
      method: "POST",
      url: `/tasks/${task.id}/retry`,
      headers,
      payload: { extraTokens: 0 },
    });
    expect(retryZeroRes.statusCode).toBe(200);
    const retryZeroBody = retryZeroRes.json<{
      ok: boolean;
      task: { status: string; tokensUsed: number; tokenBudget: number };
    }>();
    expect(retryZeroBody.ok).toBe(true);
    expect(retryZeroBody.task.status).toBe("todo");
    expect(retryZeroBody.task.tokensUsed).toBe(12_000);
    expect(retryZeroBody.task.tokenBudget).toBe(500_000);

    await app.closeAll();
  });

  it("supports direct single-agent task assignment via targetAgent and rejects invalid roles", async () => {
    const config = loadConfig({ MOCK: "1" });
    const app = await buildServer(config);
    const headers = await getAuthHeaders(app);

    const invalidRes = await app.fastify.inject({
      method: "POST",
      url: "/tasks",
      headers,
      payload: { title: "Giao sai vai trò", targetAgent: "unknown-role" },
    });
    expect(invalidRes.statusCode).toBe(400);

    const directRes = await app.fastify.inject({
      method: "POST",
      url: "/tasks",
      headers,
      payload: {
        title: "Tra cứu xu hướng riêng cho Research",
        description: "Chỉ cần Research tra cứu",
        targetAgent: "research",
      },
    });
    expect(directRes.statusCode).toBe(201);
    const directBody = directRes.json<{ task: { id: string; assigneeId: string | null } }>();
    expect(directBody.task.assigneeId).toBe("research");

    await new Promise((resolve) => setTimeout(resolve, 30));

    const metricsRes = await app.fastify.inject({
      method: "GET",
      url: "/metrics/agents",
      headers,
    });
    expect(metricsRes.statusCode).toBe(200);
    const metricsBody = metricsRes.json<{
      totalTurns: number;
      agents: { agentId: string; turns: number }[];
    }>();
    expect(metricsBody.totalTurns).toBe(1);
    expect(metricsBody.agents.find((a) => a.agentId === "research")?.turns).toBe(1);
    expect(metricsBody.agents.find((a) => a.agentId === "coder")?.turns).toBe(0);

    await app.closeAll();
  });
});
