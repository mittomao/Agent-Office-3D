import { AGENT_PROFILES, useAgentUiStore } from "../../scene/agents/agentStore";
import type { ConnectionStatus } from "../../stores/eventStore";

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
  const activeCount = AGENT_PROFILES.filter((p) => {
    const state = snapshots[p.id]?.state;
    return state === "working" || state === "walking" || state === "talking" || state === "thinking";
  }).length;

  const badge = STATUS_BADGE[connectionStatus];

  return (
    <div
      className="pointer-events-none absolute inset-x-4 bottom-3 z-10 flex items-center justify-between rounded-xl border border-slate-700/70 bg-[#0F141B]/85 px-4 py-2 text-xs shadow-lg backdrop-blur-md"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center gap-2.5 text-slate-200">
        <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" aria-hidden="true" />
        <span className="font-mono font-medium">
          {activeCount}/{AGENT_PROFILES.length} AI Agents đang hoạt động — Three.js + WebSocket
        </span>
      </div>
      <span className={`font-mono font-semibold tracking-wide ${badge.className}`}>
        {badge.label}
      </span>
    </div>
  );
}
