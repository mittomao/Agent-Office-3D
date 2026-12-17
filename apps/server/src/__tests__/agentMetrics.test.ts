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

  it("builds cumulative timelines with adaptive granularity (turn vs day vs month)", () => {
    const emptyReport = aggregateAgentMetrics([]);
    expect(emptyReport.timeline).toEqual([]);

    const dayMetrics = [
      {
        id: "m1",
        taskId: "t1",
        userId: "u1",
        agentId: "planner",
        model: "gemini-3.5-flash-lite",
        inputTokens: 1000,
        outputTokens: 500,
        totalTokens: 1500,
        costUsd: 0.001,
        durationMs: 1000,
        steps: 1,
        toolCalls: 1,
        status: "ok" as const,
        createdAt: "2026-12-10T09:00:00.000Z",
      },
      {
        id: "m2",
        taskId: "t1",
        userId: "u1",
        agentId: "coder",
        model: "gemini-3.5-flash-lite",
        inputTokens: 2000,
        outputTokens: 2000,
        totalTokens: 4000,
        costUsd: 0.003,
        durationMs: 2500,
        steps: 2,
        toolCalls: 2,
        status: "ok" as const,
        createdAt: "2026-12-12T14:00:00.000Z",
      },
    ];
    const dayReport = aggregateAgentMetrics(dayMetrics);
    expect(dayReport.timelineGranularity).toBe("day");
    expect(dayReport.timeline).toHaveLength(2);
    expect(dayReport.timeline[0]?.totalTokens).toBe(1500);
    expect(dayReport.timeline[0]?.byAgent.planner?.tokens).toBe(1500);
    expect(dayReport.timeline[0]?.byAgent.coder?.tokens).toBe(0);
    expect(dayReport.timeline[1]?.totalTokens).toBe(5500);
    expect(dayReport.timeline[1]?.byAgent.planner?.tokens).toBe(1500);
    expect(dayReport.timeline[1]?.byAgent.coder?.tokens).toBe(4000);

    const [firstDay, secondDay] = dayMetrics;
    expect(firstDay).toBeDefined();
    expect(secondDay).toBeDefined();
    if (!firstDay || !secondDay) return;

    const monthMetrics = [
      { ...firstDay, createdAt: "2026-09-01T09:00:00.000Z" },
      { ...secondDay, createdAt: "2026-12-12T14:00:00.000Z" },
    ];
    const monthReport = aggregateAgentMetrics(monthMetrics);
    expect(monthReport.timelineGranularity).toBe("month");
    expect(monthReport.timeline).toHaveLength(2);
  });
});
