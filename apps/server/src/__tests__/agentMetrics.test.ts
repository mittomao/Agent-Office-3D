import { describe, expect, it } from "vitest";
import { aggregateAgentMetrics } from "../agents/metricsAggregator.js";
import { InMemoryOfficeStore } from "../db/eventStore.js";

describe("per-agent performance & token metrics", () => {
  it("records and filters metrics per user in InMemoryOfficeStore", async () => {
    const store = new InMemoryOfficeStore();
    await store.recordAgentMetric({
      taskId: "task-1",
      userId: "user-a",
      agentId: "planner",
      model: "gemini-3.5-flash",
      inputTokens: 1200,
      outputTokens: 400,
      totalTokens: 1600,
      costUsd: 0.00042,
      durationMs: 2100,
      steps: 1,
      toolCalls: 1,
      status: "ok",
    });
    await store.recordAgentMetric({
      taskId: "task-2",
      userId: "user-b",
      agentId: "coder",
      model: "gemini-3.5-flash",
      inputTokens: 5000,
      outputTokens: 3000,
      totalTokens: 8000,
      costUsd: 0.00255,
      durationMs: 6400,
      steps: 3,
      toolCalls: 2,
      status: "ok",
    });

    const userAMetrics = await store.listAgentMetrics("user-a");
    expect(userAMetrics).toHaveLength(1);
    expect(userAMetrics[0]?.agentId).toBe("planner");

    const allMetrics = await store.listAgentMetrics();
    expect(allMetrics).toHaveLength(2);
  });

  it("aggregates per-agent totals, averages, sharePct, and ratings accurately", async () => {
    const store = new InMemoryOfficeStore();
    await store.recordAgentMetric({
      taskId: "task-1",
      userId: "user-demo",
      agentId: "planner",
      model: "gemini-3.5-flash",
      inputTokens: 1000,
      outputTokens: 500,
      totalTokens: 1500,
      costUsd: 0.00045,
      durationMs: 2000,
      steps: 1,
      toolCalls: 1,
      status: "ok",
    });
    await store.recordAgentMetric({
      taskId: "task-1",
      userId: "user-demo",
      agentId: "research",
      model: "gemini-3.5-flash",
      inputTokens: 11000,
      outputTokens: 2000,
      totalTokens: 13000,
      costUsd: 0.00285,
      durationMs: 9000,
      steps: 3,
      toolCalls: 3,
      status: "ok",
    });
    await store.recordAgentMetric({
      taskId: "task-2",
      userId: "user-demo",
      agentId: "coder",
      model: "gemini-3.5-flash",
      inputTokens: 3000,
      outputTokens: 2500,
      totalTokens: 5500,
      costUsd: 0.00195,
      durationMs: 18000,
      steps: 2,
      toolCalls: 2,
      status: "ok",
    });

    const rows = await store.listAgentMetrics("user-demo");
    const report = aggregateAgentMetrics(rows);

    expect(report.totalTurns).toBe(3);
    expect(report.totalTokens).toBe(20000);
    expect(report.totalInputTokens).toBe(15000);
    expect(report.totalOutputTokens).toBe(5000);

    const research = report.agents.find((a) => a.agentId === "research");
    expect(research?.totalTokens).toBe(13000);
    expect(research?.sharePct).toBe(65);
    expect(research?.rating).toBe("heavy");

    const coder = report.agents.find((a) => a.agentId === "coder");
    expect(coder?.avgDurationMs).toBe(18000);
    expect(coder?.rating).toBe("watch");

    const planner = report.agents.find((a) => a.agentId === "planner");
    expect(planner?.rating).toBe("optimal");

    const director = report.agents.find((a) => a.agentId === "director");
    expect(director?.turns).toBe(0);
    expect(director?.rating).toBe("idle");
  });
});
