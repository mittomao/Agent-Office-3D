import {
  BarChart3,
  Box,
  FlaskConical,
  FolderOpen,
  Kanban,
  Keyboard,
  LogOut,
  Music,
  PanelLeftClose,
  PanelLeftOpen,
  Pause,
  Play,
  Plus,
  ScrollText,
  Sparkles,
} from "lucide-react";
import { AGENT_PROFILES, useAgentUiStore, type RobotFsmState } from "../../scene/agents/agentStore";
import type { AuthUser } from "../../stores/authStore";
import { useEventStore, type ConnectionStatus } from "../../stores/eventStore";
import { PRESET_MUSIC_TRACKS, useMusicStore } from "../../stores/musicStore";

export type ActiveTab = "office" | "tasks" | "files" | "costs" | "logs";

const STATUS_BADGE: Record<ConnectionStatus, { text: string; dot: string }> = {
  connecting: { text: "Đang kết nối", dot: "bg-[#F08A5D]" },
  connected: { text: "Đã kết nối", dot: "bg-[#5BD68A]" },
  disconnected: { text: "Mất kết nối", dot: "bg-slate-500" },
  error: { text: "Lỗi kết nối", dot: "bg-rose-500" },
};

const AGENT_ROLE_VI: Record<string, string> = {
  director: "Chỉ đạo",
  planner: "Kế hoạch",
  research: "Tra cứu",
  coder: "Thực thi",
  reviewer: "Kiểm duyệt",
  tester: "Kiểm thử",
};

const AGENT_STATE_VI: Record<RobotFsmState, { label: string; textClass: string; active: boolean }> =
  {
    idle: { label: "Nghỉ", textClass: "text-slate-400", active: false },
    sitting: { label: "Ngồi", textClass: "text-slate-400", active: false },
    walking: { label: "Đang đi", textClass: "text-amber-300", active: true },
    working: { label: "Làm việc", textClass: "text-[#4C8DF6]", active: true },
    talking: { label: "Đang nói", textClass: "text-[#5BD68A]", active: true },
    thinking: { label: "Suy nghĩ", textClass: "text-violet-300", active: true },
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
  onOpenShortcuts: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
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
  onOpenShortcuts,
  collapsed,
  onToggleCollapse,
}: SidebarProps) {
  const snapshots = useAgentUiStore((s) => s.snapshots);
  const isMusicPlaying = useMusicStore((s) => s.isPlaying);
  const isMusicOpen = useMusicStore((s) => s.isOpen);
  const toggleMusicOpen = useMusicStore((s) => s.toggleOpen);
  const setMusicPlaying = useMusicStore((s) => s.setPlaying);
  const currentTrackId = useMusicStore((s) => s.currentTrackId);
  const customTracks = useMusicStore((s) => s.customTracks);
  const currentTrack =
    [...customTracks, ...PRESET_MUSIC_TRACKS].find((t) => t.id === currentTrackId) ??
    PRESET_MUSIC_TRACKS[0];
  const serverMode = useEventStore((s) => s.serverMode);
  const liveTasks = useEventStore((s) => s.tasks);
  const apiTasks = useEventStore((s) => s.apiTasks);
  const badge = STATUS_BADGE[status];

  const mergedStatus = new Map<string, string>();
  for (const t of apiTasks) mergedStatus.set(t.id, t.status);
  for (const [id, t] of Object.entries(liveTasks)) mergedStatus.set(id, t.status);
  const runningTaskCount = Array.from(mergedStatus.values()).filter((s) => s === "running").length;

  return (
    <aside
      aria-label="Thanh điều hướng chính"
      className={`flex h-full shrink-0 flex-col border-r border-slate-800/90 bg-[#1A212C] text-slate-100 transition-[width] duration-200 ${
        collapsed ? "w-[68px]" : "w-64"
      }`}
    >
      {/* Brand + collapse toggle + New Task */}
      <div className={`border-b border-slate-800 ${collapsed ? "p-2.5" : "p-4"}`}>
        <div className={`flex items-center ${collapsed ? "justify-center" : "justify-between gap-2"}`}>
          {!collapsed && (
            <div className="flex min-w-0 items-center gap-2">
              <span className="truncate text-base font-bold tracking-tight">
                Agent <span className="text-[#4C8DF6]">Office</span> 3D
              </span>
              <span
                title={badge.text}
                className={`h-2 w-2 shrink-0 rounded-full ${badge.dot}`}
                aria-label={badge.text}
              />
            </div>
          )}

          <button
            type="button"
            onClick={onToggleCollapse}
            title={collapsed ? "Mở rộng thanh bên (B)" : "Thu gọn thanh bên (B)"}
            aria-label={collapsed ? "Mở rộng thanh bên" : "Thu gọn thanh bên"}
            className="rounded-lg border border-slate-700/80 bg-[#0F141B] p-1.5 text-slate-400 transition hover:border-[#4C8DF6] hover:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#4C8DF6]"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenNewTask}
          title="Giao việc mới (⌘K / Ctrl+K)"
          aria-label="Giao việc mới"
          className={`mt-3 flex w-full items-center rounded-xl bg-[#4C8DF6] font-semibold text-slate-950 shadow-sm shadow-[#4C8DF6]/20 transition hover:bg-[#6aa1fa] focus:outline-none focus:ring-2 focus:ring-[#4C8DF6] ${
            collapsed ? "justify-center p-2" : "justify-between px-3 py-2 text-xs"
          }`}
        >
          <span className="flex items-center gap-1.5">
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            {!collapsed && <span>Giao việc mới</span>}
          </span>
          {!collapsed && (
            <kbd className="rounded bg-slate-950/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-950/80">
              ⌘K
            </kbd>
          )}
        </button>
      </div>

      {/* Navigation */}
      <nav
        aria-label="Chế độ xem"
        className={`space-y-1 border-b border-slate-800 ${collapsed ? "p-2" : "p-3"}`}
      >
        <button
          type="button"
          onClick={() => {
            onSelectTab("office");
          }}
          title="Văn phòng 3D (Phím 1)"
          className={`flex w-full items-center rounded-lg text-xs font-medium transition focus:outline-none focus:ring-2 focus:ring-[#4C8DF6] ${
            collapsed ? "justify-center p-2.5" : "gap-2.5 px-3 py-2"
          } ${
            activeTab === "office"
              ? "bg-[#4C8DF6]/15 text-[#4C8DF6]"
              : "text-slate-300 hover:bg-[#0F141B]"
          }`}
        >
          <Box className="h-4 w-4 shrink-0" aria-hidden="true" />
          {!collapsed && <span>Văn phòng 3D</span>}
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectTab("tasks");
          }}
          title={`Bảng công việc (Phím 2)${runningTaskCount > 0 ? ` — ${String(runningTaskCount)} đang chạy` : ""}`}
          className={`relative flex w-full items-center rounded-lg text-xs font-medium transition focus:outline-none focus:ring-2 focus:ring-[#4C8DF6] ${
            collapsed ? "justify-center p-2.5" : "justify-between px-3 py-2"
          } ${
            activeTab === "tasks"
              ? "bg-[#4C8DF6]/15 text-[#4C8DF6]"
              : "text-slate-300 hover:bg-[#0F141B]"
          }`}
        >
          <span className="flex items-center gap-2.5">
            <Kanban className="h-4 w-4 shrink-0" aria-hidden="true" />
            {!collapsed && <span>Bảng công việc</span>}
          </span>
          {runningTaskCount > 0 &&
            (collapsed ? (
              <span
                className="absolute right-1.5 top-1.5 h-2 w-2 animate-pulse rounded-full bg-[#4C8DF6]"
                aria-hidden="true"
              />
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#4C8DF6]/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#4C8DF6]">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#4C8DF6]" />
                {runningTaskCount}
              </span>
            ))}
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectTab("files");
          }}
          title="Workspace (Phím 5)"
          className={`flex w-full items-center rounded-lg text-xs font-medium transition focus:outline-none focus:ring-2 focus:ring-[#4C8DF6] ${
            collapsed ? "justify-center p-2.5" : "gap-2.5 px-3 py-2"
          } ${
            activeTab === "files"
              ? "bg-[#4C8DF6]/15 text-[#4C8DF6]"
              : "text-slate-300 hover:bg-[#0F141B]"
          }`}
        >
          <FolderOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
          {!collapsed && <span>Workspace</span>}
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectTab("costs");
          }}
          title="Chi phí (Phím 3)"
          className={`flex w-full items-center rounded-lg text-xs font-medium transition focus:outline-none focus:ring-2 focus:ring-[#4C8DF6] ${
            collapsed ? "justify-center p-2.5" : "gap-2.5 px-3 py-2"
          } ${
            activeTab === "costs"
              ? "bg-[#4C8DF6]/15 text-[#4C8DF6]"
              : "text-slate-300 hover:bg-[#0F141B]"
          }`}
        >
          <BarChart3 className="h-4 w-4 shrink-0" aria-hidden="true" />
          {!collapsed && <span>Chi phí</span>}
        </button>

        <div className="mt-1 border-t border-slate-800/80 pt-1">
          <button
            type="button"
            onClick={() => {
              onSelectTab("logs");
            }}
            title={`Nhật ký hệ thống (Phím 4) — ${String(eventCount)} sự kiện`}
            className={`flex w-full items-center rounded-lg text-xs font-medium transition focus:outline-none focus:ring-2 focus:ring-[#4C8DF6] ${
              collapsed ? "justify-center p-2.5" : "justify-between px-3 py-2"
            } ${
              activeTab === "logs"
                ? "bg-[#4C8DF6]/15 text-[#4C8DF6]"
                : "text-slate-400 hover:bg-[#0F141B] hover:text-slate-200"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <ScrollText className="h-4 w-4 shrink-0" aria-hidden="true" />
              {!collapsed && <span>Nhật ký hệ thống</span>}
            </span>
            {!collapsed && (
              <span className="rounded bg-[#0F141B] px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                {eventCount}
              </span>
            )}
          </button>
        </div>
      </nav>

      {/* Agent list */}
      <div className={`flex-1 overflow-y-auto ${collapsed ? "p-2" : "p-3"}`}>
        {!collapsed && (
          <div className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Nhân sự AI ({AGENT_PROFILES.length})
          </div>
        )}
        <div className="space-y-1.5">
          {AGENT_PROFILES.map((agent) => {
            const snap = snapshots[agent.id];
            const stateInfo = isMusicPlaying
              ? { label: "Chill", textClass: "text-rose-300", active: true }
              : AGENT_STATE_VI[snap?.state ?? "idle"];
            const active = selectedAgentId === agent.id;
            return (
              <button
                key={agent.id}
                type="button"
                onClick={() => {
                  onSelectAgent(agent.id);
                }}
                title={`${agent.name} · ${AGENT_ROLE_VI[agent.role] ?? agent.role} (${stateInfo.label})`}
                className={`flex w-full items-center rounded-xl border transition focus:outline-none focus:ring-2 focus:ring-[#4C8DF6] ${
                  collapsed ? "justify-center p-2" : "justify-between px-3 py-2 text-left"
                } ${
                  active
                    ? "border-[#4C8DF6] bg-[#0F141B]"
                    : "border-slate-800 bg-[#0F141B]/60 hover:border-slate-700"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="relative flex h-2.5 w-2.5 shrink-0">
                    {stateInfo.active && (
                      <span
                        className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75"
                        style={{ backgroundColor: agent.color }}
                      />
                    )}
                    <span
                      className="relative inline-flex h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: agent.color }}
                    />
                  </span>
                  {!collapsed && (
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-slate-100">
                        {agent.name}
                      </div>
                      <div className={`text-[11px] font-medium ${stateInfo.textClass}`}>
                        {stateInfo.label}
                      </div>
                    </div>
                  )}
                </div>
                {!collapsed && (
                  <span className="rounded bg-slate-800/70 px-1.5 py-0.5 text-[10px] text-slate-400">
                    {AGENT_ROLE_VI[agent.role] ?? agent.role}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Music toggle bar — neatly docked in Sidebar so it never overlaps panels */}
      <div className={`border-t border-slate-800 ${collapsed ? "p-2" : "px-3 py-2"}`}>
        <div className={`flex items-center gap-1.5 ${collapsed ? "justify-center" : ""}`}>
          <button
            type="button"
            onClick={toggleMusicOpen}
            title={
              isMusicOpen
                ? "Đóng trình phát nhạc YouTube"
                : isMusicPlaying && currentTrack
                  ? `Đang phát: ${currentTrack.title} (Nhấn để mở)`
                  : "Mở nhạc nền YouTube"
            }
            aria-expanded={isMusicOpen}
            aria-label={isMusicOpen ? "Đóng trình phát nhạc YouTube" : "Mở trình phát nhạc YouTube"}
            className={`flex min-w-0 flex-1 items-center rounded-lg border text-[11px] font-medium transition focus:outline-none focus:ring-2 focus:ring-rose-500 ${
              collapsed ? "justify-center p-2" : "gap-2 px-2.5 py-1.5"
            } ${
              isMusicOpen || isMusicPlaying
                ? "border-rose-500/50 bg-rose-500/15 text-rose-200"
                : "border-slate-700/80 bg-[#0F141B] text-slate-300 hover:border-slate-500 hover:text-white"
            }`}
          >
            <Music
              className={`h-3.5 w-3.5 shrink-0 ${
                isMusicPlaying ? "animate-pulse text-rose-400" : "text-slate-400"
              }`}
              aria-hidden="true"
            />
            {!collapsed && (
              <span className="truncate">
                {isMusicPlaying && currentTrack ? currentTrack.title : "Nhạc YouTube"}
              </span>
            )}
          </button>
          {!collapsed && (
            <button
              type="button"
              onClick={() => {
                setMusicPlaying(!isMusicPlaying);
              }}
              title={isMusicPlaying ? "Tạm dừng nhạc" : "Phát nhạc ngay"}
              aria-label={isMusicPlaying ? "Tạm dừng nhạc nền" : "Phát nhạc nền"}
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition ${
                isMusicPlaying
                  ? "border-rose-500 bg-rose-500 text-white hover:bg-rose-400"
                  : "border-slate-700 bg-[#0F141B] text-slate-300 hover:border-rose-500 hover:text-rose-300"
              }`}
            >
              {isMusicPlaying ? (
                <Pause className="h-3 w-3" aria-hidden="true" />
              ) : (
                <Play className="h-3 w-3" aria-hidden="true" />
              )}
            </button>
          )}
        </div>
      </div>

      {serverMode && (
        <div className={`border-t border-slate-800 ${collapsed ? "p-2" : "px-3 py-2.5"}`}>
          <div
            title={
              serverMode.mockMode
                ? "Chế độ: Mock (Giả lập)"
                : `Model mặc định: ${serverMode.model}`
            }
            className={`flex items-center rounded-lg border text-[11px] font-medium ${
              collapsed ? "justify-center p-2" : "gap-1.5 px-2.5 py-1.5"
            } ${
              serverMode.mockMode
                ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                : "border-sky-500/40 bg-sky-500/10 text-sky-300"
            }`}
          >
            {serverMode.mockMode ? (
              <>
                <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {!collapsed && <span className="truncate">Chế độ: Mock (Giả lập)</span>}
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {!collapsed && <span className="truncate">Model: {serverMode.model}</span>}
              </>
            )}
          </div>
        </div>
      )}

      {/* User footer */}
      <div
        className={`flex items-center border-t border-slate-800 ${
          collapsed ? "flex-col justify-center gap-2 p-2" : "justify-between gap-2 p-3"
        }`}
      >
        {!collapsed && (
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-semibold text-slate-100">{user.name}</div>
            <div className="truncate text-[11px] text-slate-400">{user.email}</div>
          </div>
        )}
        <div className={`flex items-center gap-1.5 ${collapsed ? "flex-col" : ""}`}>
          <button
            type="button"
            onClick={onOpenShortcuts}
            title="Phím tắt nhanh (?)"
            aria-label="Mở bảng phím tắt nhanh"
            className="rounded-lg border border-slate-700 bg-[#0F141B] p-2 text-slate-300 transition hover:border-[#4C8DF6] hover:text-[#4C8DF6] focus:outline-none focus:ring-2 focus:ring-[#4C8DF6]"
          >
            <Keyboard className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onLogout}
            title={`Đăng xuất (${user.email})`}
            aria-label="Đăng xuất"
            className="rounded-lg border border-slate-700 bg-[#0F141B] p-2 text-slate-300 transition hover:border-rose-500 hover:text-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-500"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </aside>
  );
}
