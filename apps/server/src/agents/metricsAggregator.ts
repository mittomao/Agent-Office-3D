import type { AgentTurnMetric } from "../db/eventStore.js";
import { ALL_AGENT_PROFILES } from "./roles.js";

export type AgentEfficiencyRating = "idle" | "optimal" | "watch" | "heavy";

export interface AgentPerformanceSummary {
  agentId: string;
  name: string;
  role: string;
  color: string;
  turns: number;
  errorTurns: number;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  costUsd: number;
  avgTokensPerTurn: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  avgDurationMs: number;
  avgSteps: number;
  toolCalls: number;
  sharePct: number;
  rating: AgentEfficiencyRating;
  hint: string;
}

export interface AgentMetricsReport {
  totalTurns: number;
  totalTokens: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  totalCostUsd: number;
  agents: AgentPerformanceSummary[];
}

function evaluateAgent(
  turns: number,
  errorTurns: number,
  avgTokensPerTurn: number,
  avgDurationMs: number,
  avgSteps: number,
  sharePct: number,
): { rating: AgentEfficiencyRating; hint: string } {
  if (turns === 0) {
    return { rating: "idle", hint: "Chưa có dữ liệu chạy" };
  }
  const errorRate = errorTurns / turns;
  if (errorRate >= 0.3) {
    return {
      rating: "heavy",
      hint: "Tỷ lệ lỗi cao — kiểm tra model hoặc ngân sách token",
    };
  }
  if (avgTokensPerTurn >= 12_000 || (turns >= 2 && sharePct >= 50)) {
    return {
      rating: "heavy",
      hint: "Tiêu thụ nhiều token — nên rút gọn ngữ cảnh hoặc dùng model Lite",
    };
  }
  if (avgDurationMs >= 15_000) {
    return {
      rating: "watch",
      hint: "Thời gian xử lý chậm — cân nhắc model tốc độ cao hơn",
    };
  }
  if (avgSteps >= 4) {
    return {
      rating: "watch",
      hint: "Số bước trung bình cao — có thể gộp/tối ưu gọi công cụ",
    };
  }
  return { rating: "optimal", hint: "Hiệu năng ổn định" };
}

export function aggregateAgentMetrics(metrics: readonly AgentTurnMetric[]): AgentMetricsReport {
  let grandTotalTokens = 0;
  let grandInputTokens = 0;
  let grandOutputTokens = 0;
  let grandCostUsd = 0;

  for (const m of metrics) {
    grandTotalTokens += m.totalTokens;
    grandInputTokens += m.inputTokens;
    grandOutputTokens += m.outputTokens;
    grandCostUsd += m.costUsd;
  }

  const agents: AgentPerformanceSummary[] = ALL_AGENT_PROFILES.map((profile) => {
    const rows = metrics.filter((m) => m.agentId === profile.id);
    const turns = rows.length;
    let errorTurns = 0;
    let inputTokens = 0;
    let outputTokens = 0;
    let totalTokens = 0;
    let costUsd = 0;
    let totalDurationMs = 0;
    let totalSteps = 0;
    let toolCalls = 0;

    for (const r of rows) {
      if (r.status === "error") errorTurns += 1;
      inputTokens += r.inputTokens;
      outputTokens += r.outputTokens;
      totalTokens += r.totalTokens;
      costUsd += r.costUsd;
      totalDurationMs += r.durationMs;
      totalSteps += r.steps;
      toolCalls += r.toolCalls;
    }

    const avgTokensPerTurn = turns > 0 ? Math.round(totalTokens / turns) : 0;
    const avgInputTokens = turns > 0 ? Math.round(inputTokens / turns) : 0;
    const avgOutputTokens = turns > 0 ? Math.round(outputTokens / turns) : 0;
    const avgDurationMs = turns > 0 ? Math.round(totalDurationMs / turns) : 0;
    const avgSteps = turns > 0 ? Number((totalSteps / turns).toFixed(1)) : 0;
    const sharePct =
      grandTotalTokens > 0 ? Number(((totalTokens / grandTotalTokens) * 100).toFixed(1)) : 0;

    const { rating, hint } = evaluateAgent(
      turns,
      errorTurns,
      avgTokensPerTurn,
      avgDurationMs,
      avgSteps,
      sharePct,
    );

    return {
      agentId: profile.id,
      name: profile.name,
      role: profile.role,
      color: profile.color,
      turns,
      errorTurns,
      inputTokens,
      outputTokens,
      totalTokens,
      costUsd: Number(costUsd.toFixed(6)),
      avgTokensPerTurn,
      avgInputTokens,
      avgOutputTokens,
      avgDurationMs,
      avgSteps,
      toolCalls,
      sharePct,
      rating,
      hint,
    };
  }).sort((a, b) => b.totalTokens - a.totalTokens || b.turns - a.turns);

  return {
    totalTurns: metrics.length,
    totalTokens: grandTotalTokens,
    totalInputTokens: grandInputTokens,
    totalOutputTokens: grandOutputTokens,
    totalCostUsd: Number(grandCostUsd.toFixed(6)),
    agents,
  };
}
