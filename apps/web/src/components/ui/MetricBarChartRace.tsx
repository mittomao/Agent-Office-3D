import { Pause, Play } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { AGENT_PROFILES } from "../../scene/agents/agentStore";
import {
  computeNiceAxis,
  formatAxisTick,
  formatRaceValue,
  type RaceMetricKind,
} from "./metricBarChartRaceUtils";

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

interface MetricBarChartRaceProps {
  timeline: readonly AgentTimelinePoint[];
  granularity: TimelineGranularity;
  rangeLabel: string;
}

type RoleCategoryId = "coordination" | "research" | "execution" | "quality";

const ROLE_CATEGORIES: readonly {
  id: RoleCategoryId;
  label: string;
  color: string;
  agentIds: readonly string[];
}[] = [
  { id: "coordination", label: "Điều phối", color: "#4C8DF6", agentIds: ["director", "planner"] },
  { id: "research", label: "Nghiên cứu", color: "#8B5CF6", agentIds: ["research"] },
  { id: "execution", label: "Thực thi", color: "#5BD68A", agentIds: ["coder"] },
  { id: "quality", label: "Kiểm định", color: "#F08A5D", agentIds: ["reviewer", "tester"] },
];

const METRIC_OPTIONS: readonly {
  id: RaceMetricKind;
  label: string;
  title: string;
  totalPrefix: string;
  totalSuffix: string;
}[] = [
  {
    id: "tokens",
    label: "Token",
    title: "Token tiêu thụ theo nhân sự AI",
    totalPrefix: "Tổng ",
    totalSuffix: " tokens",
  },
  {
    id: "costUsd",
    label: "Chi phí ($)",
    title: "Chi phí ước tính theo nhân sự AI",
    totalPrefix: "Tổng ",
    totalSuffix: "",
  },
  {
    id: "turns",
    label: "Lượt chạy",
    title: "Số lượt xử lý theo nhân sự AI",
    totalPrefix: "Tổng ",
    totalSuffix: "",
  },
];

const GRANULARITY_SUBTITLE: Record<TimelineGranularity, string> = {
  turn: "Tích lũy theo từng lượt chạy",
  hour: "Tích lũy theo khung giờ",
  day: "Tích lũy theo ngày",
  month: "Tích lũy theo tháng",
};

const ROW_HEIGHT = 44;

function getAgentCategory(agentId: string): RoleCategoryId {
  for (const cat of ROLE_CATEGORIES) {
    if (cat.agentIds.includes(agentId)) return cat.id;
  }
  return "execution";
}

function readMetric(val: AgentTimelineValue | undefined, metric: RaceMetricKind): number {
  if (!val) return 0;
  if (metric === "costUsd") return val.costUsd;
  if (metric === "turns") return val.turns;
  return val.tokens;
}

export function MetricBarChartRace({
  timeline,
  granularity,
  rangeLabel,
}: MetricBarChartRaceProps) {
  const [metric, setMetric] = useState<RaceMetricKind>("tokens");
  const [currentIndex, setCurrentIndex] = useState<number>(() => Math.max(0, timeline.length - 1));
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedMultiplier, setSpeedMultiplier] = useState<1 | 2>(1);
  const [hoveredAgentId, setHoveredAgentId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<RoleCategoryId | null>(null);

  // Sync slider to latest point whenever timeline length or last key changes
  const lastKey = timeline[timeline.length - 1]?.key ?? "";
  useEffect(() => {
    setIsPlaying(false);
    setCurrentIndex(Math.max(0, timeline.length - 1));
  }, [timeline.length, lastKey]);

  // Playback loop
  useEffect(() => {
    if (!isPlaying || timeline.length <= 1) return;
    const intervalMs = speedMultiplier === 2 ? 420 : 850;
    const timer = window.setInterval(() => {
      setCurrentIndex((prev) => {
        if (prev >= timeline.length - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, intervalMs);
    return () => {
      window.clearInterval(timer);
    };
  }, [isPlaying, speedMultiplier, timeline.length]);

  const safeIndex = Math.min(currentIndex, Math.max(0, timeline.length - 1));
  const currentPoint = timeline[safeIndex] ?? null;

  const rankedAgents = useMemo(() => {
    if (!currentPoint) return [];
    const items = AGENT_PROFILES.map((profile) => {
      const value = readMetric(currentPoint.byAgent[profile.id], metric);
      return {
        ...profile,
        category: getAgentCategory(profile.id),
        value,
      };
    });

    items.sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
    return items.map((item, rank) => ({ ...item, rank }));
  }, [currentPoint, metric]);

  const rankById = useMemo(() => {
    const map = new Map<string, { rank: number; value: number; category: RoleCategoryId }>();
    for (const item of rankedAgents) {
      map.set(item.id, { rank: item.rank, value: item.value, category: item.category });
    }
    return map;
  }, [rankedAgents]);

  const maxBarValue = useMemo(() => {
    let maxVal = 0;
    for (const item of rankedAgents) {
      if (item.value > maxVal) maxVal = item.value;
    }
    return maxVal;
  }, [rankedAgents]);

  const { axisMax, ticks } = useMemo(() => computeNiceAxis(maxBarValue, 5), [maxBarValue]);

  const metricMeta = METRIC_OPTIONS.find((m) => m.id === metric) ?? METRIC_OPTIONS[0];

  const handleTogglePlay = () => {
    if (timeline.length <= 1) return;
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (safeIndex >= timeline.length - 1) {
      setCurrentIndex(0);
    }
    setIsPlaying(true);
  };

  if (timeline.length === 0 || !currentPoint) {
    return null;
  }

  const totalValue =
    metric === "costUsd"
      ? currentPoint.totalCostUsd
      : metric === "turns"
        ? currentPoint.totalTurns
        : currentPoint.totalTokens;

  const firstPoint = timeline[0];
  const lastPoint = timeline[timeline.length - 1];
  const canAnimate = timeline.length > 1;
  const chartHeight = AGENT_PROFILES.length * ROW_HEIGHT;

  return (
    <div className="mb-6 rounded-2xl border border-slate-800/90 bg-[#141922] p-5 text-slate-100 shadow-lg">
      {/* Top header: Title + Metric switcher */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold tracking-tight text-slate-100">
            {metricMeta?.title}
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            {GRANULARITY_SUBTITLE[granularity]} · {rangeLabel}
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-xl border border-slate-800 bg-[#0F141B] p-0.5">
          {METRIC_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                setMetric(opt.id);
              }}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                metric === opt.id
                  ? "bg-[#4C8DF6] text-slate-950"
                  : "text-slate-400 hover:text-slate-100"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Big Period Label + Running Total */}
      <div className="mt-4 mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <div className="text-2xl font-bold tracking-tight text-white tabular-nums">
          {currentPoint.label}
        </div>
        <div className="font-mono text-sm font-medium text-slate-300 tabular-nums">
          {metricMeta?.totalPrefix}
          <span className="font-semibold text-white">{formatRaceValue(totalValue, metric)}</span>
          {metricMeta?.totalSuffix}
        </div>
      </div>

      {/* Chart Area: Top Axis + Vertical Gridlines + Animated Ranked Horizontal Bars */}
      <div className="mt-2">
        {/* Top Axis Labels */}
        <div className="mb-2 flex items-center">
          <div className="w-24 shrink-0 sm:w-28" />
          <div className="relative h-5 flex-1 pr-16">
            {ticks.map((tick) => {
              const leftPct = Math.min(100, (tick / axisMax) * 100);
              return (
                <span
                  key={tick}
                  style={{ left: `${String(leftPct)}%` }}
                  className="absolute top-0 -translate-x-1/2 font-mono text-[11px] text-slate-500 tabular-nums"
                >
                  {formatAxisTick(tick, metric)}
                </span>
              );
            })}
          </div>
        </div>

        {/* Bars Container */}
        <div className="relative" style={{ height: `${String(chartHeight)}px` }}>
          {/* Subtle Vertical Gridlines */}
          <div className="pointer-events-none absolute inset-y-0 left-24 right-16 sm:left-28">
            <div className="absolute inset-y-0 left-0 w-px bg-slate-800/90" />
            {ticks.map((tick) => {
              const leftPct = Math.min(100, (tick / axisMax) * 100);
              return (
                <div
                  key={tick}
                  style={{ left: `${String(leftPct)}%` }}
                  className="absolute inset-y-0 w-px bg-slate-800/50"
                />
              );
            })}
          </div>

          {/* Ranked Bars — fixed key order for smooth CSS translateY overtaking */}
          {AGENT_PROFILES.map((profile) => {
            const info = rankById.get(profile.id);
            const rank = info?.rank ?? 0;
            const value = info?.value ?? 0;
            const category = info?.category ?? "execution";
            const widthPct = maxBarValue > 0 ? Math.min(100, (value / axisMax) * 100) : 0;

            const isHighlighted =
              hoveredAgentId === profile.id ||
              (selectedCategory !== null && selectedCategory === category);
            const isDimmed =
              (hoveredAgentId !== null && hoveredAgentId !== profile.id) ||
              (selectedCategory !== null && selectedCategory !== category);

            return (
              <div
                key={profile.id}
                onMouseEnter={() => {
                  setHoveredAgentId(profile.id);
                }}
                onMouseLeave={() => {
                  setHoveredAgentId(null);
                }}
                style={{
                  transform: `translateY(${String(rank * ROW_HEIGHT)}px)`,
                  height: `${String(ROW_HEIGHT)}px`,
                }}
                className={`absolute inset-x-0 top-0 flex items-center transition-all duration-500 ease-out ${
                  isDimmed ? "opacity-35" : "opacity-100"
                }`}
              >
                {/* Left Agent Label */}
                <div
                  className={`w-24 shrink-0 truncate pr-3 text-right text-xs transition-colors sm:w-28 ${
                    isHighlighted ? "font-bold text-white" : "font-medium text-slate-300"
                  }`}
                >
                  {profile.name}
                </div>

                {/* Bar + Right Value */}
                <div className="relative flex flex-1 items-center pr-16">
                  <div
                    className="relative flex h-7 items-center transition-[width] duration-500 ease-out"
                    style={{ width: `${String(Math.max(widthPct, value > 0 ? 1.5 : 0))}%` }}
                  >
                    {/* Translucent dark-tinted bar fill */}
                    <div
                      className="h-full w-full rounded-r-sm transition-colors"
                      style={{
                        backgroundColor: `${profile.color}${isHighlighted ? "52" : "38"}`,
                      }}
                    />
                    {/* Bright right-edge accent cap (signature look) */}
                    {value > 0 && (
                      <span
                        className="absolute bottom-0 right-0 top-0 w-1 rounded-r-sm"
                        style={{ backgroundColor: profile.color }}
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <span
                    className={`ml-2.5 shrink-0 font-mono text-xs tabular-nums transition-colors ${
                      isHighlighted ? "font-bold text-white" : "font-medium text-slate-200"
                    }`}
                  >
                    {formatRaceValue(value, metric)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Category Legend Pills (clickable to filter/highlight) */}
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-800/70 pt-3">
        {ROLE_CATEGORIES.map((cat) => {
          const active = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setSelectedCategory((prev) => (prev === cat.id ? null : cat.id));
              }}
              className={`inline-flex items-center gap-2 rounded-lg px-1.5 py-0.5 text-xs transition ${
                active
                  ? "bg-slate-800 font-semibold text-white"
                  : selectedCategory !== null
                    ? "text-slate-500 hover:text-slate-300"
                    : "text-slate-300 hover:text-white"
              }`}
            >
              {/* Split-color pill icon matching reference */}
              <span
                className="relative inline-flex h-3 w-3.5 overflow-hidden rounded-[3px]"
                style={{ backgroundColor: `${cat.color}40` }}
                aria-hidden="true"
              >
                <span
                  className="ml-auto h-full w-1"
                  style={{ backgroundColor: cat.color }}
                />
              </span>
              <span>{cat.label}</span>
            </button>
          );
        })}
      </div>

      {/* Bottom Playback Bar: Play/Pause + Timeline Scrubber */}
      <div className="mt-4 flex items-center gap-3.5">
        <button
          type="button"
          disabled={!canAnimate}
          onClick={handleTogglePlay}
          aria-label={isPlaying ? "Tạm dừng biểu đồ" : "Phát biểu đồ theo thời gian"}
          title={canAnimate ? (isPlaying ? "Tạm dừng" : "Phát quá trình tăng trưởng") : "Cần từ 2 mốc trở lên để phát"}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-700 bg-[#1E2532] text-slate-100 transition hover:border-[#4C8DF6] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          {isPlaying ? (
            <Pause className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Play className="ml-0.5 h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>

        <div className="min-w-0 flex-1">
          <div className="relative flex items-center">
            <input
              type="range"
              min={0}
              max={Math.max(0, timeline.length - 1)}
              step={1}
              value={safeIndex}
              disabled={!canAnimate}
              onChange={(e) => {
                setIsPlaying(false);
                setCurrentIndex(Number(e.target.value));
              }}
              aria-label="Kéo mốc thời gian biểu đồ"
              className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-slate-800 accent-slate-300 disabled:cursor-not-allowed disabled:opacity-50"
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
            <span>{firstPoint?.shortLabel ?? ""}</span>
            <span className="font-mono text-[10px] text-slate-500">
              {safeIndex + 1}/{timeline.length}
            </span>
            <span>{lastPoint?.shortLabel ?? ""}</span>
          </div>
        </div>

        {canAnimate && (
          <button
            type="button"
            onClick={() => {
              setSpeedMultiplier((prev) => (prev === 1 ? 2 : 1));
            }}
            title="Đổi tốc độ phát"
            className="shrink-0 rounded-lg border border-slate-700 bg-[#0F141B] px-2 py-1 font-mono text-[11px] font-semibold text-slate-300 transition hover:border-[#4C8DF6] hover:text-white"
          >
            {speedMultiplier}×
          </button>
        )}
      </div>
    </div>
  );
}
