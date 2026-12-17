import { Cpu, Gauge, MessageSquare, Send, Sparkles, Wrench, X } from "lucide-react";
import { useEffect, useState } from "react";
import { apiFetch } from "../../lib/api";
import { AGENT_PROFILES, useAgentUiStore, type RobotFsmState } from "../../scene/agents/agentStore";
import { useEventStore } from "../../stores/eventStore";
import { useMusicStore } from "../../stores/musicStore";
import { AGENT_CATALOG } from "./agentCatalog";
import type { NewTaskDraft } from "./NewTaskModal";

interface AgentPersonalMetrics {
  turns: number;
  avgTokensPerTurn: number;
  avgDurationMs: number;
  avgSteps: number;
  costUsd: number;
  rating: "idle" | "optimal" | "watch" | "heavy";
}

const STATE_LABELS: Record<RobotFsmState, string> = {
  idle: "Nghỉ ngơi",
  walking: "Đang di chuyển",
  sitting: "Đang ngồi",
  working: "Đang làm việc",
  talking: "Đang trao đổi",
  thinking: "Đang suy nghĩ",
};

interface AgentDetailPanelProps {
  agentId: string;
  onClose: () => void;
  onAssignDirectTask?: (draft: NewTaskDraft) => void;
}

export function AgentDetailPanel({
  agentId,
  onClose,
  onAssignDirectTask,
}: AgentDetailPanelProps) {
  const profile = AGENT_PROFILES.find((a) => a.id === agentId);
  const snapshot = useAgentUiStore((s) => s.snapshots[agentId]);
  const isMusicPlaying = useMusicStore((s) => s.isPlaying);
  const events = useEventStore((s) => s.events);
  const [activeModel, setActiveModel] = useState<string>("");
  const [isAuto, setIsAuto] = useState<boolean>(true);
  const [availableModels, setAvailableModels] = useState<string[]>([]);
  const [savingModel, setSavingModel] = useState(false);
  const [metrics, setMetrics] = useState<AgentPersonalMetrics | null>(null);

  useEffect(() => {
    let active = true;
    void Promise.all([apiFetch("/agents"), apiFetch("/metrics/agents?range=all")])
      .then(async ([agentsRes, metricsRes]) => {
        if (!active) return;
        if (agentsRes.ok) {
          const data = (await agentsRes.json()) as {
            agents?: { id: string; model?: string; isAuto?: boolean }[];
            availableModels?: string[];
          };
          const found = data.agents?.find((a) => a.id === agentId);
          if (found?.model) setActiveModel(found.model);
          if (typeof found?.isAuto === "boolean") setIsAuto(found.isAuto);
          if (Array.isArray(data.availableModels)) setAvailableModels(data.availableModels);
        }
        if (metricsRes.ok) {
          const report = (await metricsRes.json()) as {
            agents?: (AgentPersonalMetrics & { agentId: string })[];
          };
          const foundMetric = report.agents?.find((m) => m.agentId === agentId) ?? null;
          setMetrics(foundMetric);
        }
      })
      .catch(() => {
        // Ignore transient network errors
      });
    return () => {
      active = false;
    };
  }, [agentId]);

  if (!profile) return null;

  const handleModelChange = async (value: string) => {
    setSavingModel(true);
    try {
      const nextModel = value === "__auto__" ? null : value;
      const res = await apiFetch(`/agents/${agentId}/model`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: nextModel }),
      });
      if (res.ok) {
        const data = (await res.json()) as { model?: string; isAuto?: boolean };
        if (data.model) setActiveModel(data.model);
        if (typeof data.isAuto === "boolean") setIsAuto(data.isAuto);
      }
    } finally {
      setSavingModel(false);
    }
  };

  const agentEvents = events
    .filter((env) => "agentId" in env.event && env.event.agentId === agentId)
    .slice(0, 12);
  const catalog = AGENT_CATALOG[profile.role];

  return (
    <aside
      aria-label={`Chi tiết ${profile.name}`}
      className="animate-slide-in-right fixed bottom-4 right-4 top-4 z-30 flex w-[340px] max-w-[calc(100vw-2rem)] flex-col rounded-2xl border border-slate-800 bg-[#1A212C]/95 p-4 text-slate-100 shadow-2xl backdrop-blur"
    >
      <div className="mb-3 flex shrink-0 items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2.5">
          <span className="h-3.5 w-3.5 rounded" style={{ backgroundColor: profile.color }} />
          <div>
            <h2 className="text-sm font-bold">{profile.name}</h2>
            <p className="text-[11px] text-slate-400">
              {catalog.roleVi} · {profile.deskId}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng bảng chi tiết agent"
          className="rounded-lg border border-slate-700 bg-[#0F141B] p-1.5 text-slate-400 hover:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#4C8DF6]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
        {/* Role profile & Direct Task CTA */}
        <div className="mb-3 rounded-xl border border-slate-800 bg-[#0F141B] p-3">
          <p className="text-xs leading-relaxed text-slate-200">{catalog.tagline}</p>

          <ul className="mt-2.5 space-y-1 text-[11px] text-slate-400">
            {catalog.strengths.map((point) => (
              <li key={point} className="flex items-start gap-1.5">
                <span
                  className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: profile.color }}
                  aria-hidden="true"
                />
                <span>{point}</span>
              </li>
            ))}
          </ul>

          <div className="mt-2.5 flex flex-wrap gap-1">
            {catalog.capabilities.map((cap) => (
              <span
                key={cap}
                className="rounded-md border border-slate-700/80 bg-[#1A212C] px-2 py-0.5 text-[10px] font-medium text-slate-300"
              >
                {cap}
              </span>
            ))}
          </div>

          {onAssignDirectTask && (
            <div className="mt-3 space-y-2 border-t border-slate-800 pt-2.5">
              <button
                type="button"
                onClick={() => {
                  onAssignDirectTask({
                    title: "",
                    description: "",
                    priority: profile.role === "director" ? "important" : "normal",
                    tokenBudget: 40_000,
                    targetAgent: profile.role,
                  });
                }}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#4C8DF6] px-3 py-2 text-xs font-semibold text-slate-950 transition hover:bg-[#6BA1FA]"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Giao việc riêng cho {profile.name}</span>
              </button>

              <div>
                <div className="mb-1 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  <Sparkles className="h-3 w-3 text-amber-400" aria-hidden="true" />
                  <span>Thử giao nhanh</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {catalog.exampleTasks.map((ex) => (
                    <button
                      key={ex.label}
                      type="button"
                      onClick={() => {
                        onAssignDirectTask({
                          title: ex.title,
                          description: ex.description,
                          priority: profile.role === "director" ? "important" : "normal",
                          tokenBudget: ex.tokenBudget,
                          targetAgent: profile.role,
                        });
                      }}
                      className="rounded-lg border border-slate-700 bg-[#1A212C] px-2 py-1 text-[11px] text-slate-300 transition hover:border-[#4C8DF6] hover:text-white"
                    >
                      {ex.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="mb-3 rounded-xl border border-slate-800 bg-[#0F141B] p-3">
        <div className="text-[11px] text-slate-400">Trạng thái hiện tại</div>
        <div className="mt-1 text-sm font-semibold text-slate-100">
          {isMusicPlaying ? "Chill (Đang nghe nhạc)" : STATE_LABELS[snapshot?.state ?? "idle"]}
        </div>
        {snapshot?.speechText && (
          <div className="mt-2 flex items-start gap-2 rounded-lg bg-[#1A212C] p-2 text-xs text-slate-200">
            <MessageSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#5BD68A]" aria-hidden="true" />
            <span>{snapshot.speechText}</span>
          </div>
        )}
      </div>

      {activeModel && (
        <div className="mb-4 rounded-xl border border-slate-800 bg-[#0F141B] p-3">
          <div className="mb-1.5 flex items-center justify-between text-[11px]">
            <span className="flex items-center gap-1.5 text-slate-400">
              <Cpu className="h-3.5 w-3.5 text-[#4C8DF6]" aria-hidden="true" />
              <span>Model AI đang dùng</span>
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                isAuto
                  ? "bg-emerald-500/15 text-emerald-300"
                  : "bg-amber-500/15 text-amber-300"
              }`}
            >
              {isAuto ? "Mặc định" : "Tùy chọn"}
            </span>
          </div>
          <div className="mb-2 font-mono text-xs font-semibold text-slate-100">{activeModel}</div>
          {availableModels.length > 0 && activeModel !== "mock" && (
            <select
              value={isAuto ? "__auto__" : activeModel}
              disabled={savingModel}
              onChange={(e) => {
                void handleModelChange(e.target.value);
              }}
              aria-label={`Chọn model cho ${profile.name}`}
              className="w-full rounded-lg border border-slate-700 bg-[#1A212C] px-2.5 py-1.5 font-mono text-[11px] text-slate-200 focus:border-[#4C8DF6] focus:outline-none disabled:opacity-50"
            >
              <option value="__auto__">Mặc định (GEMINI_MODEL)</option>
              {availableModels.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {metrics && metrics.turns > 0 && (
        <div className="mb-4 rounded-xl border border-slate-800 bg-[#0F141B] p-3">
          <div className="mb-2 flex items-center justify-between text-[11px]">
            <span className="flex items-center gap-1.5 text-slate-400">
              <Gauge className="h-3.5 w-3.5 text-[#5BD68A]" aria-hidden="true" />
              <span>Hiệu năng cá nhân</span>
            </span>
            <span className="font-mono text-[10px] text-slate-400">{metrics.turns} lượt</span>
          </div>
          <div className="grid grid-cols-3 gap-2 font-mono text-[11px]">
            <div>
              <div className="font-sans text-[10px] text-slate-500">Token/lượt</div>
              <div className="font-semibold text-slate-100">
                {metrics.avgTokensPerTurn.toLocaleString("en-US")}
              </div>
            </div>
            <div>
              <div className="font-sans text-[10px] text-slate-500">Thời gian</div>
              <div className="font-semibold text-slate-100">
                {metrics.avgDurationMs < 1000
                  ? `${String(metrics.avgDurationMs)}ms`
                  : `${(metrics.avgDurationMs / 1000).toFixed(1)}s`}
              </div>
            </div>
            <div>
              <div className="font-sans text-[10px] text-slate-500">Chi phí</div>
              <div className="font-semibold text-[#F59E0B]">${metrics.costUsd.toFixed(4)}</div>
            </div>
          </div>
        </div>
      )}

      <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
        Hoạt động gần đây
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto pr-1">
        {agentEvents.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-[#0F141B] p-4 text-center text-xs text-slate-400">
            Chưa có sự kiện nào cho {profile.name}.
          </div>
        ) : (
          agentEvents.map((env) => (
            <div
              key={env.id}
              className="rounded-xl border border-slate-800 bg-[#0F141B] px-3 py-2 text-xs"
            >
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span className="flex items-center gap-1 font-mono text-[#4C8DF6]">
                  <Wrench className="h-3 w-3" aria-hidden="true" />
                  {env.event.type}
                </span>
                <span>#{env.seq}</span>
              </div>
              {env.event.type === "agent.say" && (
                <p className="mt-1 text-slate-200">"{env.event.text}"</p>
              )}
              {env.event.type === "tool.call" && (
                <p className="mt-1 text-slate-200">
                  {env.event.tool} ({env.event.status})
                  {env.event.summary ? ` — ${env.event.summary}` : ""}
                </p>
              )}
              {env.event.type === "agent.state" && (
                <p className="mt-1 text-slate-300">Trạng thái: {env.event.state}</p>
              )}
              {env.event.type === "agent.moveTo" && (
                <p className="mt-1 text-slate-300">
                  Di chuyển:{" "}
                  {typeof env.event.target === "string"
                    ? env.event.target
                    : `(${String(env.event.target.x)}, ${String(env.event.target.z)})`}
                </p>
              )}
            </div>
          ))
        )}
        </div>
      </div>
    </aside>
  );
}
