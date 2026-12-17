import { Clock, Coins, Cpu, Gauge, Layers, RefreshCw, Trash2, TrendingUp } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch } from "../../lib/api";
import { AGENT_PROFILES } from "../../scene/agents/agentStore";
import { useEventStore } from "../../stores/eventStore";
import {
  MetricBarChartRace,
  type AgentTimelinePoint,
  type TimelineGranularity,
} from "./MetricBarChartRace";

interface CostTaskItem {
  id: string;
  title: string;
  status: "todo" | "running" | "done" | "failed";
  assigneeId: string | null;
  tokenBudget: number;
  tokensUsed: number;
  costUsd?: number;
  createdAt?: string;
}

type AgentEfficiencyRating = "idle" | "optimal" | "watch" | "heavy";

interface AgentPerformanceSummary {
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

interface AgentMetricsReport {
  totalTurns: number;
  totalTokens: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  totalCostUsd: number;
  agents: AgentPerformanceSummary[];
  timelineGranularity?: TimelineGranularity;
  timeline?: AgentTimelinePoint[];
}

type TimeRange = "today" | "7d" | "all";

const TIME_RANGES: readonly { value: TimeRange; label: string }[] = [
  { value: "today", label: "Hôm nay" },
  { value: "7d", label: "7 ngày" },
  { value: "all", label: "Tất cả" },
];

const RATING_BADGE: Record<AgentEfficiencyRating, { label: string; className: string }> = {
  idle: { label: "Chưa chạy", className: "bg-slate-800 text-slate-400" },
  optimal: { label: "Tối ưu", className: "bg-[#5BD68A]/15 text-[#5BD68A]" },
  watch: { label: "Cần theo dõi", className: "bg-amber-500/15 text-amber-300" },
  heavy: { label: "Tốn token", className: "bg-rose-500/15 text-rose-300" },
};

function formatDurationSec(ms: number): string {
  if (ms <= 0) return "0s";
  if (ms < 1000) return `${String(ms)}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

interface CostDashboardProps {
  onInspectTask?: (taskId: string) => void;
}

export function CostDashboard({ onInspectTask }: CostDashboardProps) {
  const [tasks, setTasks] = useState<CostTaskItem[]>([]);
  const [metricsReport, setMetricsReport] = useState<AgentMetricsReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [timeRange, setTimeRange] = useState<TimeRange>("all");
  const [confirmCleanup, setConfirmCleanup] = useState(false);
  const [cleaning, setCleaning] = useState(false);
  const [showAllTasks, setShowAllTasks] = useState(false);
  const liveTasks = useEventStore((s) => s.tasks);

  const loadData = useCallback(async (range: TimeRange) => {
    setLoading(true);
    try {
      const [tasksRes, metricsRes] = await Promise.all([
        apiFetch("/tasks"),
        apiFetch(`/metrics/agents?range=${range}`),
      ]);
      if (tasksRes.ok) {
        const data = (await tasksRes.json()) as { tasks?: CostTaskItem[] };
        if (Array.isArray(data.tasks)) {
          setTasks(data.tasks);
        }
      }
      if (metricsRes.ok) {
        const report = (await metricsRes.json()) as AgentMetricsReport;
        setMetricsReport(report);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const initialLoadRef = useRef(true);

  useEffect(() => {
    if (initialLoadRef.current) {
      initialLoadRef.current = false;
      void loadData(timeRange);
      return;
    }
    const timer = setTimeout(() => {
      void loadData(timeRange);
    }, 300);
    return () => {
      clearTimeout(timer);
    };
  }, [loadData, timeRange, liveTasks]);

  const handleCleanupOldTasks = async () => {
    setCleaning(true);
    try {
      const res = await apiFetch("/tasks", { method: "DELETE" });
      if (res.ok) {
        setConfirmCleanup(false);
        await loadData(timeRange);
      }
    } finally {
      setCleaning(false);
    }
  };

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const sevenDaysAgo = now.getTime() - 7 * 24 * 60 * 60 * 1000;

  const filteredTasks = tasks.filter((t) => {
    if (timeRange === "all" || !t.createdAt) return true;
    const ts = Date.parse(t.createdAt);
    if (Number.isNaN(ts)) return true;
    return timeRange === "today" ? ts >= startOfToday : ts >= sevenDaysAgo;
  });

  const sortedTasksByTokens = [...filteredTasks].sort((a, b) => b.tokensUsed - a.tokensUsed);
  const visibleTasks = showAllTasks ? sortedTasksByTokens : sortedTasksByTokens.slice(0, 5);
  const cleanableCount = tasks.filter((t) => t.status === "done" || t.status === "failed").length;
  const totalTokens = filteredTasks.reduce((sum, t) => sum + t.tokensUsed, 0);
  const totalBudget = filteredTasks.reduce((sum, t) => sum + t.tokenBudget, 0);
  const totalCostUsd = filteredTasks.reduce(
    (sum, t) => sum + (t.costUsd ?? (t.tokensUsed / 1_000_000) * 0.6),
    0,
  );
  const budgetPct = totalBudget > 0 ? Math.min(100, (totalTokens / totalBudget) * 100) : 0;

  return (
    <section className="flex h-full flex-col overflow-y-auto bg-[#0F141B] p-6 text-slate-100">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Bảng thống kê Chi phí & Hiệu năng AI</h2>
          <p className="text-xs text-slate-400">
            Đo lường chi tiết Input/Output token, chi phí và tốc độ xử lý của từng nhân sự AI.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl border border-slate-800 bg-[#1A212C] p-0.5 text-xs">
            {TIME_RANGES.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => {
                  setTimeRange(item.value);
                }}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition ${
                  timeRange === item.value
                    ? "bg-[#4C8DF6] text-slate-950"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {cleanableCount > 0 &&
            (confirmCleanup ? (
              <div className="flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-950/40 px-2.5 py-1.5 text-xs">
                <span className="text-[11px] text-rose-200">
                  Xóa {cleanableCount} task cũ?
                </span>
                <button
                  type="button"
                  disabled={cleaning}
                  onClick={() => {
                    void handleCleanupOldTasks();
                  }}
                  className="rounded-lg bg-rose-500 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-rose-400 disabled:opacity-50"
                >
                  {cleaning ? "Đang xóa..." : "Xác nhận"}
                </button>
                <button
                  type="button"
                  disabled={cleaning}
                  onClick={() => {
                    setConfirmCleanup(false);
                  }}
                  className="rounded-lg border border-slate-700 bg-[#1A212C] px-2 py-0.5 text-[11px] text-slate-300 hover:text-white"
                >
                  Hủy
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setConfirmCleanup(true);
                }}
                className="flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs font-medium text-rose-300 hover:bg-rose-950/60"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Dọn dẹp tác vụ cũ ({cleanableCount})</span>
              </button>
            ))}

          <button
            type="button"
            onClick={() => {
              void loadData(timeRange);
            }}
            className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#1A212C] px-3 py-2 text-xs font-medium text-slate-200 hover:border-[#4C8DF6]"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Làm mới</span>
          </button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-800 bg-[#1A212C] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Tổng Token tiêu thụ</span>
            <Cpu className="h-4 w-4 text-[#4C8DF6]" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-white">
            {totalTokens.toLocaleString("en-US")}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            Ngân sách cấp: {totalBudget.toLocaleString("en-US")} tokens
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#1A212C] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Chi phí ước tính (USD)</span>
            <Coins className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-[#F59E0B]">
            ${totalCostUsd.toFixed(4)}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            Tính trên {filteredTasks.length} tác vụ ({metricsReport?.totalTurns ?? 0} lượt nhân sự)
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#1A212C] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Tỷ lệ sử dụng ngân sách</span>
            <TrendingUp className="h-4 w-4 text-[#5BD68A]" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-[#5BD68A]">
            {budgetPct.toFixed(1)}%
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#0F141B]">
            <div
              className="h-full rounded-full bg-[#5BD68A] transition-all"
              style={{ width: `${String(budgetPct)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Animated Bar Chart Race */}
      {metricsReport?.timeline && metricsReport.timeline.length > 0 && (
        <MetricBarChartRace
          timeline={metricsReport.timeline}
          granularity={metricsReport.timelineGranularity ?? "turn"}
          rangeLabel={
            TIME_RANGES.find((r) => r.value === timeRange)?.label ?? "Tất cả"
          }
        />
      )}

      {/* Real Per-Agent Performance & Token Evaluation */}
      <div className="mb-6 rounded-2xl border border-slate-800 bg-[#1A212C] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Gauge className="h-4 w-4 text-[#4C8DF6]" aria-hidden="true" />
            <h3 className="text-sm font-bold">Đánh giá Hiệu năng & Token theo từng nhân sự AI</h3>
          </div>
          {metricsReport && metricsReport.totalTurns > 0 && (
            <span className="font-mono text-[11px] text-slate-400">
              In: {metricsReport.totalInputTokens.toLocaleString("en-US")} · Out:{" "}
              {metricsReport.totalOutputTokens.toLocaleString("en-US")} ({metricsReport.totalTurns}{" "}
              lượt)
            </span>
          )}
        </div>

        {!metricsReport || metricsReport.totalTurns === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 bg-[#0F141B]/60 p-5 text-center text-xs text-slate-400">
            Chưa có dữ liệu đo theo từng lượt nhân sự trong khoảng thời gian này. Hãy chạy 1 tác vụ
            mới để ghi nhận chính xác Input/Output token, thời gian xử lý và số bước của từng nhân
            viên.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {metricsReport.agents.map((item) => {
              const badge = RATING_BADGE[item.rating];
              return (
                <div
                  key={item.agentId}
                  className="rounded-xl border border-slate-800 bg-[#0F141B] p-3.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: item.color }}
                        aria-hidden="true"
                      />
                      <span className="font-semibold text-slate-100">{item.name}</span>
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                        {item.turns} lượt
                      </span>
                      {item.errorTurns > 0 && (
                        <span className="rounded bg-rose-500/15 px-1.5 py-0.5 font-mono text-[10px] text-rose-300">
                          {item.errorTurns} lỗi
                        </span>
                      )}
                    </div>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${badge.className}`}>
                      {badge.label}
                    </span>
                  </div>

                  {/* Token share bar */}
                  <div className="mt-2.5 flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${String(item.sharePct)}%`,
                          backgroundColor: item.color,
                        }}
                      />
                    </div>
                    <span className="w-11 text-right font-mono text-[10px] text-slate-400">
                      {item.sharePct.toFixed(1)}%
                    </span>
                  </div>

                  {/* Detailed telemetry grid */}
                  <div className="mt-2.5 grid grid-cols-3 gap-2 rounded-lg bg-[#1A212C]/70 p-2 font-mono text-[11px]">
                    <div>
                      <div className="font-sans text-[10px] text-slate-400">Tổng / TB lượt</div>
                      <div className="text-slate-100">
                        {item.totalTokens.toLocaleString("en-US")}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        ~{item.avgTokensPerTurn.toLocaleString("en-US")}/lượt
                      </div>
                    </div>
                    <div>
                      <div className="font-sans text-[10px] text-slate-400">Input / Output</div>
                      <div className="text-sky-300">{item.inputTokens.toLocaleString("en-US")}</div>
                      <div className="text-[10px] text-emerald-300">
                        {item.outputTokens.toLocaleString("en-US")} out
                      </div>
                    </div>
                    <div>
                      <div className="font-sans text-[10px] text-slate-400">Tốc độ & Chi phí</div>
                      <div className="flex items-center gap-1 text-slate-100">
                        <Clock className="h-3 w-3 text-slate-400" aria-hidden="true" />
                        <span>{formatDurationSec(item.avgDurationMs)}</span>
                      </div>
                      <div className="text-[10px] text-[#F59E0B]">${item.costUsd.toFixed(4)}</div>
                    </div>
                  </div>

                  <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-slate-400">
                    <span>{item.hint}</span>
                    {item.turns > 0 && (
                      <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[10px] text-slate-500">
                        <Layers className="h-3 w-3" aria-hidden="true" />
                        {item.avgSteps} bước · {item.toolCalls} tool
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Top 5 highest-token tasks */}
      <div className="rounded-2xl border border-slate-800 bg-[#1A212C] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold">
              {showAllTasks
                ? `Tất cả tác vụ theo lượng token (${String(sortedTasksByTokens.length)})`
                : "Top 5 tác vụ tốn token nhất"}
            </h3>
            {onInspectTask && visibleTasks.length > 0 && (
              <span className="text-[11px] text-slate-400">· Nhấn để xem chi tiết</span>
            )}
          </div>
          {sortedTasksByTokens.length > 5 && (
            <button
              type="button"
              onClick={() => {
                setShowAllTasks((prev) => !prev);
              }}
              className="rounded-lg border border-slate-700 bg-[#0F141B] px-2.5 py-1 text-[11px] font-medium text-slate-300 transition hover:border-[#4C8DF6] hover:text-white"
            >
              {showAllTasks
                ? "Thu gọn về Top 5"
                : `Xem tất cả (${String(sortedTasksByTokens.length)})`}
            </button>
          )}
        </div>
        {loading ? (
          <div className="py-8 text-center text-xs text-slate-400">Đang tải dữ liệu...</div>
        ) : visibleTasks.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            Chưa có tác vụ nào trong khoảng thời gian này.
          </div>
        ) : (
          <div className="space-y-2.5">
            {visibleTasks.map((task, idx) => {
              const pct = task.tokenBudget > 0 ? Math.min(100, (task.tokensUsed / task.tokenBudget) * 100) : 0;
              const agentProfile = AGENT_PROFILES.find((a) => a.id === task.assigneeId);
              const agentName = agentProfile?.name ?? task.assigneeId ?? "Chưa giao";
              const cost = task.costUsd ?? (task.tokensUsed / 1_000_000) * 0.6;

              return (
                <div
                  key={task.id}
                  role={onInspectTask ? "button" : undefined}
                  tabIndex={onInspectTask ? 0 : undefined}
                  onClick={() => {
                    onInspectTask?.(task.id);
                  }}
                  onKeyDown={(e) => {
                    if (onInspectTask && (e.key === "Enter" || e.key === " ")) {
                      e.preventDefault();
                      onInspectTask(task.id);
                    }
                  }}
                  className={`rounded-xl border border-slate-800 bg-[#0F141B] p-3 text-xs transition ${
                    onInspectTask
                      ? "cursor-pointer hover:border-[#4C8DF6] focus:outline-none focus:ring-2 focus:ring-[#4C8DF6]"
                      : ""
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-400">
                        #{idx + 1}
                      </span>
                      <span className="truncate font-semibold text-slate-100">{task.title}</span>
                    </div>
                    <div className="flex items-center gap-3 font-mono text-[11px]">
                      <span className="inline-flex items-center gap-1.5 text-slate-400">
                        {agentProfile && (
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: agentProfile.color }}
                            aria-hidden="true"
                          />
                        )}
                        <span>{agentName}</span>
                      </span>
                      <span className="text-[#4C8DF6]">
                        {task.tokensUsed.toLocaleString("en-US")}/{task.tokenBudget.toLocaleString("en-US")}
                      </span>
                      <span className="text-[#F59E0B]">${cost.toFixed(4)}</span>
                    </div>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-[#4C8DF6]"
                      style={{ width: `${String(pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
