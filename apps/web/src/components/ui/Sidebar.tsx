import {
  BarChart3,
  Box,
  FlaskConical,
  Kanban,
  LogOut,
  Plus,
  ScrollText,
  Sparkles,
} from "lucide-react";
import { AGENT_PROFILES, useAgentUiStore, type RobotFsmState } from "../../scene/agents/agentStore";
import type { AuthUser } from "../../stores/authStore";
import { useEventStore, type ConnectionStatus } from "../../stores/eventStore";

export type ActiveTab = "office" | "tasks" | "costs" | "logs";

const STATUS_BADGE: Record<ConnectionStatus, { text: string; dot: string }> = {
  connecting: { text: "Đang kết nối", dot: "bg-[#F08A5D]" },
  connected: { text: "Đã kết nối", dot: "bg-[#5BD68A]" },
  disconnected: { text: "Mất kết nối", dot: "bg-slate-500" },
  error: { text: "Lỗi kết nối", dot: "bg-rose-500" },
};

const AGENT_STATE_VI: Record<RobotFsmState, string> = {
  idle: "Nghỉ",
  walking: "Đang đi",
  sitting: "Ngồi",
  working: "Làm việc",
  talking: "Đang nói",
  thinking: "Suy nghĩ",
};

interface SidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  selectedAgentId: string | null;
  onSelectAgent: (agentId: string) => void;
  onOpenNewTask: () => void;
  status: ConnectionStatus;
  eventCount: number;
  user: AuthUser;
  onLogout: () => void;
}

export function Sidebar({
  activeTab,
  onSelectTab,
  selectedAgentId,
  onSelectAgent,
  onOpenNewTask,
  status,
  eventCount,
  user,
  onLogout,
}: SidebarProps) {
  const snapshots = useAgentUiStore((s) => s.snapshots);
  const serverMode = useEventStore((s) => s.serverMode);
  const badge = STATUS_BADGE[status];

  return (
    <aside
      aria-label="Thanh điều hướng chính"
      className="flex h-full w-64 shrink-0 flex-col border-r border-slate-800 bg-[#1A212C] text-slate-100"
    >
      {/* Brand + connection */}
      <div className="border-b border-slate-800 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-base font-bold tracking-tight">
            Agent <span className="text-[#4C8DF6]">Office</span> 3D
          </span>
          <div className="flex items-center gap-1.5 rounded-full border border-slate-700 bg-[#0F141B] px-2 py-0.5 text-[11px]">
            <span className={`h-2 w-2 rounded-full ${badge.dot}`} />
            <span>{badge.text}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenNewTask}
          className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#4C8DF6] px-3 py-2 text-xs font-semibold text-slate-950 transition hover:bg-[#6aa1fa] focus:outline-none focus:ring-2 focus:ring-[#4C8DF6]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Giao việc mới</span>
        </button>
      </div>

      {/* Navigation */}
      <nav aria-label="Chế độ xem" className="space-y-1 border-b border-slate-800 p-3">
        <button
          type="button"
          onClick={() => {
            onSelectTab("office");
          }}
          className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition focus:outline-none focus:ring-2 focus:ring-[#4C8DF6] ${
            activeTab === "office"
              ? "bg-[#4C8DF6]/15 text-[#4C8DF6]"
              : "text-slate-300 hover:bg-[#0F141B]"
          }`}
        >
          <Box className="h-4 w-4" aria-hidden="true" />
          <span>Văn phòng 3D</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectTab("tasks");
          }}
          className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition focus:outline-none focus:ring-2 focus:ring-[#4C8DF6] ${
            activeTab === "tasks"
              ? "bg-[#4C8DF6]/15 text-[#4C8DF6]"
              : "text-slate-300 hover:bg-[#0F141B]"
          }`}
        >
          <Kanban className="h-4 w-4" aria-hidden="true" />
          <span>Bảng công việc</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectTab("costs");
          }}
          className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition focus:outline-none focus:ring-2 focus:ring-[#4C8DF6] ${
            activeTab === "costs"
              ? "bg-[#4C8DF6]/15 text-[#4C8DF6]"
              : "text-slate-300 hover:bg-[#0F141B]"
          }`}
        >
          <BarChart3 className="h-4 w-4" aria-hidden="true" />
          <span>Chi phí</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectTab("logs");
          }}
          className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-medium transition focus:outline-none focus:ring-2 focus:ring-[#4C8DF6] ${
            activeTab === "logs"
              ? "bg-[#4C8DF6]/15 text-[#4C8DF6]"
              : "text-slate-300 hover:bg-[#0F141B]"
          }`}
        >
          <span className="flex items-center gap-2.5">
            <ScrollText className="h-4 w-4" aria-hidden="true" />
            <span>Nhật ký sự kiện</span>
          </span>
          <span className="rounded bg-[#0F141B] px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
            {eventCount}
          </span>
        </button>
      </nav>

      {/* Agent list */}
      <div className="flex-1 overflow-y-auto p-3">
        <div className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Nhân sự AI ({AGENT_PROFILES.length})
        </div>
        <div className="space-y-1.5">
          {AGENT_PROFILES.map((agent) => {
            const snap = snapshots[agent.id];
            const stateLabel = AGENT_STATE_VI[snap?.state ?? "idle"];
            const active = selectedAgentId === agent.id;
            return (
              <button
                key={agent.id}
                type="button"
                onClick={() => {
                  onSelectAgent(agent.id);
                }}
                className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left transition focus:outline-none focus:ring-2 focus:ring-[#4C8DF6] ${
                  active
                    ? "border-[#4C8DF6] bg-[#0F141B]"
                    : "border-slate-800 bg-[#0F141B]/60 hover:border-slate-700"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: agent.color }}
                  />
                  <div>
                    <div className="text-xs font-semibold text-slate-100">{agent.name}</div>
                    <div className="text-[11px] text-slate-400">{stateLabel}</div>
                  </div>
                </div>
                <span className="font-mono text-[10px] text-slate-500">{agent.deskId}</span>
              </button>
            );
          })}
        </div>
      </div>

      {serverMode && (
        <div className="border-t border-slate-800 px-3 py-2.5">
          <div
            className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium ${
              serverMode.mockMode
                ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                : "border-sky-500/40 bg-sky-500/10 text-sky-300"
            }`}
          >
            {serverMode.mockMode ? (
              <>
                <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">Chế độ: Mock (Giả lập)</span>
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">Model: {serverMode.model}</span>
              </>
            )}
          </div>
        </div>
      )}

      {/* User footer */}
      <div className="flex items-center justify-between border-t border-slate-800 p-3">
        <div className="min-w-0">
          <div className="truncate text-xs font-semibold text-slate-100">{user.name}</div>
          <div className="truncate text-[11px] text-slate-400">{user.email}</div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          aria-label="Đăng xuất"
          className="rounded-lg border border-slate-700 bg-[#0F141B] p-2 text-slate-300 transition hover:border-rose-500 hover:text-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-500"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
