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

export type TimelineGranularity = "turn" | "hour" | "day" | "month";

export interface AgentTimelineValue {
  tokens: number;
  costUsd: number;
  turns: number;
}

export interface AgentTimelinePoint {
  key: string;
  label: string;
  shortLabel: string;
  ts: string;
  totalTokens: number;
  totalCostUsd: number;
  totalTurns: number;
  byAgent: Record<string, AgentTimelineValue>;
}

export interface AgentMetricsReport {
  totalTurns: number;
  totalTokens: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  totalCostUsd: number;
  agents: AgentPerformanceSummary[];
  timelineGranularity: TimelineGranularity;
  timeline: AgentTimelinePoint[];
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

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function getBucketInfo(
  date: Date,
  granularity: TimelineGranularity,
  turnIndex: number,
): { key: string; label: string; shortLabel: string } {
  const year = date.getFullYear();
  const month = pad2(date.getMonth() + 1);
  const day = pad2(date.getDate());
  const hour = pad2(date.getHours());
  const minute = pad2(date.getMinutes());

  if (granularity === "month") {
    return {
      key: `${String(year)}-${month}`,
      label: `Tháng ${String(date.getMonth() + 1)}, ${String(year)}`,
      shortLabel: `Thg ${month}/${String(year).slice(-2)}`,
    };
  }
  if (granularity === "day") {
    return {
      key: `${String(year)}-${month}-${day}`,
      label: `${day}/${month}/${String(year)}`,
      shortLabel: `${day}/${month}`,
    };
  }
  if (granularity === "hour") {
    return {
      key: `${String(year)}-${month}-${day}T${hour}`,
      label: `${hour}:00 · ${day}/${month}`,
      shortLabel: `${hour}:00`,
    };
  }
  return {
    key: `turn-${String(turnIndex + 1)}`,
    label: `Lượt #${String(turnIndex + 1)} · ${hour}:${minute}`,
    shortLabel: `#${String(turnIndex + 1)}`,
  };
}

function buildAgentTimeline(metrics: readonly AgentTurnMetric[]): {
  timelineGranularity: TimelineGranularity;
  timeline: AgentTimelinePoint[];
} {
  if (metrics.length === 0) {
    return { timelineGranularity: "turn", timeline: [] };
  }

  const sorted = [...metrics].sort((a, b) => {
    const ta = Date.parse(a.createdAt);
    const tb = Date.parse(b.createdAt);
    if (!Number.isNaN(ta) && !Number.isNaN(tb) && ta !== tb) {
      return ta - tb;
    }
    return a.id.localeCompare(b.id);
  });

  const uniqueMonths = new Set<string>();
  const uniqueDays = new Set<string>();
  const uniqueHours = new Set<string>();
  const parsedDates = sorted.map((m) => {
    const ms = Date.parse(m.createdAt);
    const d = Number.isNaN(ms) ? new Date(0) : new Date(ms);
    const y = d.getFullYear();
    const mo = pad2(d.getMonth() + 1);
    const da = pad2(d.getDate());
    const hr = pad2(d.getHours());
    uniqueMonths.add(`${String(y)}-${mo}`);
    uniqueDays.add(`${String(y)}-${mo}-${da}`);
    uniqueHours.add(`${String(y)}-${mo}-${da}T${hr}`);
    return d;
  });

  const firstMs = parsedDates[0]?.getTime() ?? 0;
  const lastMs = parsedDates[parsedDates.length - 1]?.getTime() ?? firstMs;
  const spanDays = (lastMs - firstMs) / (24 * 60 * 60 * 1000);

  let granularity: TimelineGranularity = "turn";
  if (spanDays > 45 && uniqueMonths.size >= 2) {
    granularity = "month";
  } else if (uniqueDays.size >= 2) {
    granularity = "day";
  } else if (uniqueHours.size >= 2) {
    granularity = "hour";
  }

  const buckets: {
    key: string;
    label: string;
    shortLabel: string;
    ts: string;
    rows: AgentTurnMetric[];
  }[] = [];
  const bucketMap = new Map<string, (typeof buckets)[number]>();

  sorted.forEach((row, idx) => {
    const d = parsedDates[idx] ?? new Date(0);
    const info = getBucketInfo(d, granularity, idx);
    let bucket = bucketMap.get(info.key);
    if (!bucket) {
      bucket = {
        key: info.key,
        label: info.label,
        shortLabel: info.shortLabel,
        ts: row.createdAt,
        rows: [],
      };
      bucketMap.set(info.key, bucket);
      buckets.push(bucket);
    }
    bucket.ts = row.createdAt;
    bucket.rows.push(row);
  });

  const cumByAgent: Record<string, AgentTimelineValue> = {};
  for (const profile of ALL_AGENT_PROFILES) {
    cumByAgent[profile.id] = { tokens: 0, costUsd: 0, turns: 0 };
  }

  let cumTokens = 0;
  let cumCostUsd = 0;
  let cumTurns = 0;

  const fullTimeline: AgentTimelinePoint[] = buckets.map((bucket) => {
    for (const r of bucket.rows) {
      cumTokens += r.totalTokens;
      cumCostUsd += r.costUsd;
      cumTurns += 1;
      const prev = cumByAgent[r.agentId] ?? { tokens: 0, costUsd: 0, turns: 0 };
      cumByAgent[r.agentId] = {
        tokens: prev.tokens + r.totalTokens,
        costUsd: Number((prev.costUsd + r.costUsd).toFixed(6)),
        turns: prev.turns + 1,
      };
    }

    const snapshotByAgent: Record<string, AgentTimelineValue> = {};
    for (const [agentId, val] of Object.entries(cumByAgent)) {
      snapshotByAgent[agentId] = { ...val };
    }

    return {
      key: bucket.key,
      label: bucket.label,
      shortLabel: bucket.shortLabel,
      ts: bucket.ts,
      totalTokens: cumTokens,
      totalCostUsd: Number(cumCostUsd.toFixed(6)),
      totalTurns: cumTurns,
      byAgent: snapshotByAgent,
    };
  });

  // Cap very long turn-level timelines to 40 evenly distributed points while preserving first & last
  const MAX_POINTS = 40;
  if (fullTimeline.length <= MAX_POINTS) {
    return { timelineGranularity: granularity, timeline: fullTimeline };
  }

  const sampled: AgentTimelinePoint[] = [];
  for (let i = 0; i < MAX_POINTS; i += 1) {
    const idx = Math.round((i * (fullTimeline.length - 1)) / (MAX_POINTS - 1));
    const point = fullTimeline[idx];
    if (point) sampled.push(point);
  }
  return { timelineGranularity: granularity, timeline: sampled };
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

  const { timelineGranularity, timeline } = buildAgentTimeline(metrics);

  return {
    totalTurns: metrics.length,
    totalTokens: grandTotalTokens,
    totalInputTokens: grandInputTokens,
    totalOutputTokens: grandOutputTokens,
    totalCostUsd: Number(grandCostUsd.toFixed(6)),
    agents,
    timelineGranularity,
    timeline,
  };
}
