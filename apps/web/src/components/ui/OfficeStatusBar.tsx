import { Activity, FlaskConical, Sparkles } from "lucide-react";
import { AGENT_PROFILES, useAgentUiStore } from "../../scene/agents/agentStore";
import { useEventStore, type ConnectionStatus } from "../../stores/eventStore";

interface OfficeStatusBarProps {
  connectionStatus: ConnectionStatus;
  onInspectTask?: (taskId: string) => void;
}

const STATUS_BADGE: Record<ConnectionStatus, { label: string; dot: string; className: string }> = {
  connected: { label: "Trực tuyến", dot: "bg-emerald-400", className: "text-emerald-400" },
  connecting: { label: "Đang kết nối...", dot: "bg-amber-400", className: "text-amber-400" },
  disconnected: { label: "Mất kết nối", dot: "bg-rose-400", className: "text-rose-400" },
  error: { label: "Lỗi kết nối", dot: "bg-rose-400", className: "text-rose-400" },
};

export function OfficeStatusBar({ connectionStatus, onInspectTask }: OfficeStatusBarProps) {
  const snapshots = useAgentUiStore((s) => s.snapshots);
  const serverMode = useEventStore((s) => s.serverMode);
  const liveTasks = useEventStore((s) => s.tasks);
  const apiTasks = useEventStore((s) => s.apiTasks);

  const activeCount = AGENT_PROFILES.filter((p) => {
    const state = snapshots[p.id]?.state;
    return state === "working" || state === "walking" || state === "talking" || state === "thinking";
  }).length;

  // Find currently running task (prefer live WS state over initial apiTasks snapshot)
  const mergedTasks = new Map<string, { id: string; title: string; status: string }>();
  for (const t of apiTasks) mergedTasks.set(t.id, { id: t.id, title: t.title, status: t.status });
  for (const [id, t] of Object.entries(liveTasks)) {
    mergedTasks.set(id, { id, title: t.title, status: t.status });
  }
  const runningTasks = Array.from(mergedTasks.values()).filter((t) => t.status === "running");
  const primaryRunning = runningTasks[0] ?? null;

  const badge = STATUS_BADGE[connectionStatus];

  return (
    <div
      className="pointer-events-none absolute inset-x-4 bottom-3 z-10 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-700/70 bg-[#0F141B]/85 px-4 py-2 text-xs shadow-lg backdrop-blur-md"
      role="status"
      aria-live="polite"
    >
      <div className="flex min-w-0 items-center gap-3 text-slate-200">
        <div className="flex shrink-0 items-center gap-2">
          <span
            className={`h-2 w-2 rounded-full ${activeCount > 0 ? "animate-pulse bg-emerald-400" : "bg-slate-500"}`}
            aria-hidden="true"
          />
          <span className="font-mono text-[11px] font-medium">
            {activeCount}/{AGENT_PROFILES.length} AI đang hoạt động
          </span>
        </div>

        {primaryRunning && (
          <button
            type="button"
            onClick={() => {
              onInspectTask?.(primaryRunning.id);
            }}
            title={`Xem chi tiết tác vụ đang chạy: ${primaryRunning.title}`}
            className="pointer-events-auto flex min-w-0 max-w-xs items-center gap-1.5 rounded-full border border-[#4C8DF6]/40 bg-[#4C8DF6]/15 px-2.5 py-0.5 text-[11px] font-medium text-[#7eb2ff] transition hover:border-[#4C8DF6] hover:bg-[#4C8DF6]/25 hover:text-white focus:outline-none focus:ring-2 focus:ring-[#4C8DF6]"
          >
            <Activity className="h-3 w-3 shrink-0 animate-pulse text-[#4C8DF6]" aria-hidden="true" />
            <span className="truncate">{primaryRunning.title}</span>
            {runningTasks.length > 1 && (
              <span className="shrink-0 rounded bg-[#4C8DF6]/25 px-1 font-mono text-[10px]">
                +{runningTasks.length - 1}
              </span>
            )}
          </button>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-3">
        {serverMode && (
          <span
            title={
              serverMode.mockMode
                ? "Đang chạy chế độ giả lập (MOCK=1), không gọi API AI thật"
                : `Đang kết nối AI thật (${serverMode.model})`
            }
            className={`pointer-events-auto inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
              serverMode.mockMode
                ? "border-amber-500/50 bg-amber-500/15 text-amber-300"
                : "border-sky-500/50 bg-sky-500/15 text-sky-300"
            }`}
          >
            {serverMode.mockMode ? (
              <>
                <FlaskConical className="h-3 w-3" aria-hidden="true" />
                <span>MOCK</span>
              </>
            ) : (
              <>
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                <span>{serverMode.model}</span>
              </>
            )}
          </span>
        )}
        <span className={`inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold ${badge.className}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${badge.dot}`} aria-hidden="true" />
          <span>{badge.label}</span>
        </span>
      </div>
    </div>
  );
}
