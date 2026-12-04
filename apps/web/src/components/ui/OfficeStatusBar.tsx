import { FlaskConical, Sparkles } from "lucide-react";
import { AGENT_PROFILES, useAgentUiStore } from "../../scene/agents/agentStore";
import { useEventStore, type ConnectionStatus } from "../../stores/eventStore";

interface OfficeStatusBarProps {
  connectionStatus: ConnectionStatus;
}

const STATUS_BADGE: Record<ConnectionStatus, { label: string; className: string }> = {
  connected: { label: "ĐÃ KẾT NỐI SERVER", className: "text-emerald-400" },
  connecting: { label: "ĐANG KẾT NỐI...", className: "text-amber-400" },
  disconnected: { label: "MẤT KẾT NỐI", className: "text-rose-400" },
  error: { label: "LỖI KẾT NỐI", className: "text-rose-400" },
};

export function OfficeStatusBar({ connectionStatus }: OfficeStatusBarProps) {
  const snapshots = useAgentUiStore((s) => s.snapshots);
  const serverMode = useEventStore((s) => s.serverMode);
  const activeCount = AGENT_PROFILES.filter((p) => {
    const state = snapshots[p.id]?.state;
    return state === "working" || state === "walking" || state === "talking" || state === "thinking";
  }).length;

  const badge = STATUS_BADGE[connectionStatus];

  return (
    <div
      className="pointer-events-none absolute inset-x-4 bottom-3 z-10 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-700/70 bg-[#0F141B]/85 px-4 py-2 text-xs shadow-lg backdrop-blur-md"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center gap-2.5 text-slate-200">
        <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" aria-hidden="true" />
        <span className="font-mono font-medium">
          {activeCount}/{AGENT_PROFILES.length} AI Agents đang hoạt động — Three.js + WebSocket
        </span>
      </div>
      <div className="flex items-center gap-3">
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
                <span>CHẾ ĐỘ MOCK (Giả lập)</span>
              </>
            ) : (
              <>
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                <span>AI THẬT • {serverMode.model}</span>
              </>
            )}
          </span>
        )}
        <span className={`font-mono font-semibold tracking-wide ${badge.className}`}>
          {badge.label}
        </span>
      </div>
    </div>
  );
}
