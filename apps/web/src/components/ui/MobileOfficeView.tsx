import { BarChart3, Box, FolderOpen, Kanban, LogOut, Music, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import {
  AGENT_PROFILES,
  agentRuntimes,
  useAgentUiStore,
  type RobotFsmState,
} from "../../scene/agents/agentStore";
import { FLOOR_SIZE } from "../../scene/layout";
import type { AuthUser } from "../../stores/authStore";
import type { ConnectionStatus } from "../../stores/eventStore";
import { useMusicStore } from "../../stores/musicStore";
import { CostDashboard } from "./CostDashboard";
import { TaskBoard } from "./TaskBoard";
import type { TaskDetailItem } from "./TaskDetailModal";
import { WorkspaceExplorer } from "./WorkspaceExplorer";

type MobileTab = "office" | "tasks" | "files" | "costs";

const STATE_LABELS: Record<RobotFsmState, string> = {
  idle: "Nghỉ",
  walking: "Đang đi",
  sitting: "Ngồi",
  working: "Làm việc",
  talking: "Đang nói",
  thinking: "Suy nghĩ",
};

interface MobileOfficeViewProps {
  user: AuthUser;
  status: ConnectionStatus;
  onSelectAgent: (agentId: string) => void;
  onOpenNewTask: () => void;
  onDuplicateTask?: (task: TaskDetailItem) => void;
  onInspectTask?: (taskId: string) => void;
  onLogout: () => void;
}

export function MobileOfficeView({
  user,
  status,
  onSelectAgent,
  onOpenNewTask,
  onDuplicateTask,
  onInspectTask,
  onLogout,
}: MobileOfficeViewProps) {
  const [tab, setTab] = useState<MobileTab>("office");
  const snapshots = useAgentUiStore((s) => s.snapshots);
  const isMusicPlaying = useMusicStore((s) => s.isPlaying);
  const isMusicOpen = useMusicStore((s) => s.isOpen);
  const toggleMusicOpen = useMusicStore((s) => s.toggleOpen);
  const [coords, setCoords] = useState<Record<string, { x: number; z: number }>>({});

  useEffect(() => {
    const sync = () => {
      const next: Record<string, { x: number; z: number }> = {};
      for (const profile of AGENT_PROFILES) {
        const rt = agentRuntimes[profile.id];
        if (rt) next[profile.id] = { x: rt.x, z: rt.z };
      }
      setCoords(next);
    };
    sync();
    const timer = window.setInterval(sync, 500);
    return () => {
      window.clearInterval(timer);
    };
  }, []);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#0F141B] text-slate-100">
      <header className="flex shrink-0 items-center justify-between border-b border-slate-800 bg-[#1A212C] px-4 py-3">
        <div>
          <h1 className="text-base font-bold">
            Agent <span className="text-[#4C8DF6]">Office</span> 3D
          </h1>
          <p className="text-[11px] text-slate-400">
            {user.name} · {status === "connected" ? "Đã kết nối" : "Đang kết nối lại"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleMusicOpen}
            aria-label={isMusicOpen ? "Đóng nhạc YouTube" : "Mở nhạc YouTube"}
            className={`rounded-lg border p-2 transition ${
              isMusicOpen || isMusicPlaying
                ? "border-rose-500/60 bg-rose-500/20 text-rose-300"
                : "border-slate-700 bg-[#0F141B] text-slate-300"
            }`}
          >
            <Music className={`h-4 w-4 ${isMusicPlaying ? "animate-pulse" : ""}`} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onOpenNewTask}
            className="flex items-center gap-1 rounded-lg bg-[#4C8DF6] px-2.5 py-1.5 text-xs font-semibold text-slate-950"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Giao việc</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            aria-label="Đăng xuất"
            className="rounded-lg border border-slate-700 bg-[#0F141B] p-2 text-slate-300"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {tab === "office" && (
          <div className="flex flex-col gap-4 p-4">
            {/* Compact 2D Minimap Card */}
            <section className="rounded-2xl border border-slate-800 bg-[#1A212C] p-4">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Bản đồ văn phòng
                </h2>
                <span className="font-mono text-[10px] text-slate-500">
                  {AGENT_PROFILES.length} nhân sự
                </span>
              </div>

              <div className="relative h-44 w-full overflow-hidden rounded-xl border border-slate-800 bg-[#0F141B]">
                {/* Zone indicators */}
                <div className="absolute left-2 top-2 h-16 w-20 rounded border border-slate-700/70 bg-[#1A212C]/50 p-1 text-[9px] text-slate-400">
                  Phòng họp
                </div>
                <div className="absolute right-2 top-2 h-14 w-24 rounded border border-slate-700/70 bg-[#1A212C]/50 p-1 text-[9px] text-slate-400">
                  Khu nghỉ
                </div>
                <div className="absolute bottom-2 left-2 h-14 w-20 rounded border border-slate-700/70 bg-[#1A212C]/50 p-1 text-[9px] text-slate-400">
                  Giải trí
                </div>

                {AGENT_PROFILES.map((agent) => {
                  const pos = coords[agent.id] ?? { x: 0, z: 0 };
                  const leftPct = ((pos.x + FLOOR_SIZE.width / 2) / FLOOR_SIZE.width) * 100;
                  const topPct = ((pos.z + FLOOR_SIZE.depth / 2) / FLOOR_SIZE.depth) * 100;
                  return (
                    <button
                      key={agent.id}
                      type="button"
                      onClick={() => {
                        onSelectAgent(agent.id);
                      }}
                      aria-label={`Xem ${agent.name}`}
                      style={{
                        left: `${String(Math.max(8, Math.min(92, leftPct)))}%`,
                        top: `${String(Math.max(10, Math.min(90, topPct)))}%`,
                        backgroundColor: agent.color,
                      }}
                      className="absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded border border-white/60 shadow transition-all duration-300"
                    />
                  );
                })}
              </div>
            </section>

            {/* Agent list */}
            <section className="space-y-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Nhân sự AI
              </h2>
              {AGENT_PROFILES.map((agent) => {
                const snap = snapshots[agent.id];
                return (
                  <button
                    key={agent.id}
                    type="button"
                    onClick={() => {
                      onSelectAgent(agent.id);
                    }}
                    className="flex w-full items-center justify-between rounded-xl border border-slate-800 bg-[#1A212C] px-4 py-3 text-left"
                  >
                    <div className="flex items-center gap-3">
                      <span className="h-3 w-3 rounded" style={{ backgroundColor: agent.color }} />
                      <div>
                        <div className="text-sm font-semibold">{agent.name}</div>
                        <div className="text-xs text-slate-400">
                          {isMusicPlaying ? "Chill" : STATE_LABELS[snap?.state ?? "idle"]}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono text-xs text-slate-500">{agent.deskId}</span>
                  </button>
                );
              })}
            </section>
          </div>
        )}

        {tab === "tasks" && (
          <TaskBoard
            connectionStatus={status}
            onOpenNewTask={onOpenNewTask}
            onDuplicateTask={onDuplicateTask}
            onReplayStart={() => {
              setTab("office");
            }}
          />
        )}

        {tab === "files" && <WorkspaceExplorer />}

        {tab === "costs" && <CostDashboard onInspectTask={onInspectTask} />}
      </div>

      {/* Bottom navigation bar */}
      <nav
        aria-label="Điều hướng di động"
        className="grid shrink-0 grid-cols-4 border-t border-slate-800 bg-[#1A212C] px-2 py-1.5"
      >
        <button
          type="button"
          onClick={() => {
            setTab("office");
          }}
          className={`flex flex-col items-center gap-1 rounded-lg py-1.5 text-[11px] font-medium transition ${
            tab === "office" ? "bg-[#4C8DF6]/15 text-[#4C8DF6]" : "text-slate-400"
          }`}
        >
          <Box className="h-4 w-4" aria-hidden="true" />
          <span>Văn phòng</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setTab("tasks");
          }}
          className={`flex flex-col items-center gap-1 rounded-lg py-1.5 text-[11px] font-medium transition ${
            tab === "tasks" ? "bg-[#4C8DF6]/15 text-[#4C8DF6]" : "text-slate-400"
          }`}
        >
          <Kanban className="h-4 w-4" aria-hidden="true" />
          <span>Công việc</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setTab("files");
          }}
          className={`flex flex-col items-center gap-1 rounded-lg py-1.5 text-[11px] font-medium transition ${
            tab === "files" ? "bg-[#4C8DF6]/15 text-[#4C8DF6]" : "text-slate-400"
          }`}
        >
          <FolderOpen className="h-4 w-4" aria-hidden="true" />
          <span>Workspace</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setTab("costs");
          }}
          className={`flex flex-col items-center gap-1 rounded-lg py-1.5 text-[11px] font-medium transition ${
            tab === "costs" ? "bg-[#4C8DF6]/15 text-[#4C8DF6]" : "text-slate-400"
          }`}
        >
          <BarChart3 className="h-4 w-4" aria-hidden="true" />
          <span>Chi phí</span>
        </button>
      </nav>
    </div>
  );
}
