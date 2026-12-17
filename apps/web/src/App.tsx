import { Trash2 } from "lucide-react";
import { lazy, Suspense, useEffect, useState } from "react";
import { AuthScreen } from "./components/auth/AuthScreen";
import { EventDebugList } from "./components/EventDebugList";
import { AgentDetailPanel } from "./components/ui/AgentDetailPanel";
import { ApprovalBanner } from "./components/ui/ApprovalBanner";
import { NewTaskModal, type NewTaskDraft } from "./components/ui/NewTaskModal";
import { OfficeCustomizer } from "./components/ui/OfficeCustomizer";
import { OfficeMusicPlayer } from "./components/ui/OfficeMusicPlayer";
import { OfficeStatusBar } from "./components/ui/OfficeStatusBar";
import { ReplayControls } from "./components/ui/ReplayControls";
import { ShortcutsModal } from "./components/ui/ShortcutsModal";
import { Sidebar, type ActiveTab } from "./components/ui/Sidebar";
import { TaskDetailModal, type TaskDetailItem } from "./components/ui/TaskDetailModal";
import { TaskToastContainer } from "./components/ui/TaskToastContainer";
import { WelcomeOnboardingCard } from "./components/ui/WelcomeOnboardingCard";
import { apiFetch } from "./lib/api";
import { useEventSocket } from "./hooks/useEventSocket";
import { AgentDevPanel } from "./scene/agents/AgentDevPanel";
import { useAuthStore } from "./stores/authStore";
import { useEventStore } from "./stores/eventStore";

const OfficeScene = lazy(() =>
  import("./scene/OfficeScene").then((m) => ({ default: m.OfficeScene })),
);
const TaskBoard = lazy(() =>
  import("./components/ui/TaskBoard").then((m) => ({ default: m.TaskBoard })),
);
const WorkspaceExplorer = lazy(() =>
  import("./components/ui/WorkspaceExplorer").then((m) => ({ default: m.WorkspaceExplorer })),
);
const CostDashboard = lazy(() =>
  import("./components/ui/CostDashboard").then((m) => ({ default: m.CostDashboard })),
);
const MobileOfficeView = lazy(() =>
  import("./components/ui/MobileOfficeView").then((m) => ({ default: m.MobileOfficeView })),
);

function ViewFallback({ label }: { label: string }) {
  return (
    <div className="flex h-full w-full items-center justify-center bg-[#0F141B] text-xs text-slate-400">
      <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-[#1A212C] px-4 py-2.5">
        <span className="h-2 w-2 animate-pulse rounded-full bg-[#4C8DF6]" aria-hidden="true" />
        <span>{label}</span>
      </div>
    </div>
  );
}

function useIsMobile(): boolean {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth < 768 : false,
  );

  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
    const onChange = () => {
      setIsMobile(media.matches);
    };
    onChange();
    media.addEventListener("change", onChange);
    return () => {
      media.removeEventListener("change", onChange);
    };
  }, []);

  return isMobile;
}

function AuthenticatedWorkspace() {
  useEventSocket();

  const isMobile = useIsMobile();
  const [activeTab, setActiveTab] = useState<ActiveTab>("office");
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const [newTaskOpen, setNewTaskOpen] = useState(false);
  const [newTaskDraft, setNewTaskDraft] = useState<NewTaskDraft | null>(null);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [toastTask, setToastTask] = useState<TaskDetailItem | null>(null);
  const [showOnboarding, setShowOnboarding] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem("agent-office.onboardingDismissed") !== "1";
    } catch {
      return true;
    }
  });

  const dismissOnboarding = () => {
    setShowOnboarding(false);
    try {
      window.localStorage.setItem("agent-office.onboardingDismissed", "1");
    } catch {
      // Ignore storage errors
    }
  };
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem("agent-office.sidebarCollapsed") === "1";
    } catch {
      return false;
    }
  });

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("agent-office.sidebarCollapsed", next ? "1" : "0");
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setNewTaskOpen((prev) => !prev);
        return;
      }

      const target = event.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        (target instanceof HTMLElement && target.isContentEditable)
      ) {
        return;
      }

      if (event.metaKey || event.ctrlKey || event.altKey) return;

      const key = event.key.toLowerCase();
      if (key === "b" || key === "[") {
        event.preventDefault();
        toggleSidebar();
      } else if (key === "1") {
        setActiveTab("office");
      } else if (key === "2") {
        setActiveTab("tasks");
      } else if (key === "3") {
        setActiveTab("costs");
      } else if (key === "4") {
        setActiveTab("logs");
      } else if (key === "5") {
        setActiveTab("files");
      } else if (event.key === "?") {
        event.preventDefault();
        setShortcutsOpen((prev) => !prev);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const status = useEventStore((s) => s.status);
  const setServerMode = useEventStore((s) => s.setServerMode);
  const events = useEventStore((s) => s.events);
  const liveTasks = useEventStore((s) => s.tasks);
  const apiTasks = useEventStore((s) => s.apiTasks);
  const pendingApprovals = useEventStore((s) => s.pendingApprovals);
  const invalidCount = useEventStore((s) => s.invalidCount);
  const clearEvents = useEventStore((s) => s.clearEvents);

  useEffect(() => {
    const pendingCount = pendingApprovals.length;
    const mergedStatus = new Map<string, string>();
    for (const t of apiTasks) mergedStatus.set(t.id, t.status);
    for (const [id, t] of Object.entries(liveTasks)) mergedStatus.set(id, t.status);
    const runningCount = Array.from(mergedStatus.values()).filter((s) => s === "running").length;

    if (pendingCount > 0) {
      document.title = `[Cần duyệt (${String(pendingCount)})] Agent Office 3D`;
    } else if (runningCount > 0) {
      document.title = `[Đang chạy ${String(runningCount)}] Agent Office 3D`;
    } else {
      document.title = "Agent Office 3D";
    }
    return () => {
      document.title = "Agent Office 3D";
    };
  }, [pendingApprovals, apiTasks, liveTasks]);

  useEffect(() => {
    let active = true;
    void fetch("/health")
      .then((r) => (r.ok ? (r.json() as Promise<{ mockMode?: boolean; model?: string }>) : null))
      .then((data) => {
        if (!active || !data || typeof data.mockMode !== "boolean") return;
        setServerMode({
          mockMode: data.mockMode,
          model: data.model ?? (data.mockMode ? "mock" : "gemini"),
        });
      })
      .catch(() => {
        // Ignore transient health check failure
      });
    return () => {
      active = false;
    };
  }, [status, setServerMode]);

  if (!user) return null;

  const handleInspectToastTask = async (taskId: string) => {
    try {
      const res = await apiFetch("/tasks");
      if (!res.ok) {
        setActiveTab("tasks");
        return;
      }
      const data = (await res.json()) as { tasks?: TaskDetailItem[] };
      const found = data.tasks?.find((t) => t.id === taskId);
      if (found) {
        setToastTask(found);
      } else {
        setActiveTab("tasks");
      }
    } catch {
      setActiveTab("tasks");
    }
  };

  const handleDuplicateTask = (source: TaskDetailItem) => {
    setNewTaskDraft({
      title: source.title,
      description: source.description,
      priority: source.priority === "important" ? "important" : "normal",
      tokenBudget: source.tokenBudget,
    });
    setNewTaskOpen(true);
  };

  return (
    <>
      {isMobile ? (
        <Suspense fallback={<ViewFallback label="Đang tải giao diện di động..." />}>
          <MobileOfficeView
            user={user}
            status={status}
            onSelectAgent={(id) => {
              setSelectedAgentId(id);
            }}
            onOpenNewTask={() => {
              setNewTaskDraft(null);
              setNewTaskOpen(true);
            }}
            onDuplicateTask={handleDuplicateTask}
            onInspectTask={(taskId) => {
              void handleInspectToastTask(taskId);
            }}
            onLogout={logout}
          />
        </Suspense>
      ) : (
        <div className="flex h-screen w-screen overflow-hidden bg-[#0F141B] text-slate-100">
          <Sidebar
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            selectedAgentId={selectedAgentId}
            onSelectAgent={(id) => {
              setSelectedAgentId((prev) => (prev === id ? null : id));
            }}
            onOpenNewTask={() => {
              setNewTaskOpen(true);
            }}
            status={status}
            eventCount={events.length}
            user={user}
            onLogout={logout}
            onOpenShortcuts={() => {
              setShortcutsOpen(true);
            }}
            collapsed={sidebarCollapsed}
            onToggleCollapse={toggleSidebar}
          />

          <main className="relative flex-1 overflow-hidden">
            {activeTab === "office" && (
              <>
                <Suspense fallback={<ViewFallback label="Đang tải Văn phòng 3D..." />}>
                  <OfficeScene />
                </Suspense>
                <AgentDevPanel />
                <OfficeCustomizer />
                <ReplayControls />
                {showOnboarding && (
                  <WelcomeOnboardingCard
                    onStartFirstTask={() => {
                      setNewTaskOpen(true);
                    }}
                    onDismiss={dismissOnboarding}
                  />
                )}
                <OfficeStatusBar
                  connectionStatus={status}
                  onInspectTask={(taskId) => {
                    void handleInspectToastTask(taskId);
                  }}
                />
              </>
            )}

            {activeTab === "tasks" && (
              <Suspense fallback={<ViewFallback label="Đang tải Bảng công việc..." />}>
                <TaskBoard
                  connectionStatus={status}
                  onOpenNewTask={() => {
                    setNewTaskDraft(null);
                    setNewTaskOpen(true);
                  }}
                  onDuplicateTask={handleDuplicateTask}
                  onReplayStart={() => {
                    setActiveTab("office");
                  }}
                />
              </Suspense>
            )}

            {activeTab === "files" && (
              <Suspense fallback={<ViewFallback label="Đang tải Workspace..." />}>
                <WorkspaceExplorer />
              </Suspense>
            )}

            {activeTab === "costs" && (
              <Suspense fallback={<ViewFallback label="Đang tải Bảng Chi phí & Hiệu năng..." />}>
                <CostDashboard
                  onInspectTask={(taskId) => {
                    void handleInspectToastTask(taskId);
                  }}
                />
              </Suspense>
            )}

            {activeTab === "logs" && (
              <section className="flex h-full flex-col p-6">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-lg font-bold">Nhật ký sự kiện WebSocket</h2>
                  <div className="flex items-center gap-2">
                    {invalidCount > 0 && (
                      <span className="rounded bg-rose-950/60 px-2.5 py-1 font-mono text-xs text-rose-300">
                        Không hợp lệ: {invalidCount}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={clearEvents}
                      className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#1A212C] px-3 py-1.5 text-xs text-slate-200 hover:border-[#4C8DF6]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Xóa nhật ký</span>
                    </button>
                  </div>
                </div>
                <div className="min-h-0 flex-1 overflow-hidden">
                  <EventDebugList events={events} />
                </div>
              </section>
            )}
          </main>
        </div>
      )}

      {selectedAgentId && (
        <AgentDetailPanel
          agentId={selectedAgentId}
          onClose={() => {
            setSelectedAgentId(null);
          }}
          onAssignDirectTask={(draft) => {
            setSelectedAgentId(null);
            setNewTaskDraft(draft);
            setNewTaskOpen(true);
          }}
        />
      )}

      <ApprovalBanner />

      <TaskToastContainer
        onInspectTask={(taskId) => {
          void handleInspectToastTask(taskId);
        }}
      />

      <ShortcutsModal
        open={shortcutsOpen}
        onClose={() => {
          setShortcutsOpen(false);
        }}
      />

      <TaskDetailModal
        task={toastTask}
        onClose={() => {
          setToastTask(null);
        }}
        onReplayStart={() => {
          setActiveTab("office");
        }}
        onDuplicate={handleDuplicateTask}
      />

      <NewTaskModal
        open={newTaskOpen}
        initialDraft={newTaskDraft}
        onClose={() => {
          setNewTaskOpen(false);
          setNewTaskDraft(null);
        }}
        onCreated={({ watchInOffice }) => {
          setActiveTab(watchInOffice ? "office" : "tasks");
        }}
      />
      <OfficeMusicPlayer />
    </>
  );
}

export function App() {
  const user = useAuthStore((s) => s.user);
  if (!user) {
    return <AuthScreen />;
  }
  return <AuthenticatedWorkspace />;
}
