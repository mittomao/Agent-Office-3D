import { Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { AuthScreen } from "./components/auth/AuthScreen";
import { EventDebugList } from "./components/EventDebugList";
import { AgentDetailPanel } from "./components/ui/AgentDetailPanel";
import { ApprovalBanner } from "./components/ui/ApprovalBanner";
import { CostDashboard } from "./components/ui/CostDashboard";
import { MobileOfficeView } from "./components/ui/MobileOfficeView";
import { NewTaskModal, type NewTaskDraft } from "./components/ui/NewTaskModal";
import { OfficeCustomizer } from "./components/ui/OfficeCustomizer";
import { OfficeMusicPlayer } from "./components/ui/OfficeMusicPlayer";
import { OfficeStatusBar } from "./components/ui/OfficeStatusBar";
import { ReplayControls } from "./components/ui/ReplayControls";
import { ShortcutsModal } from "./components/ui/ShortcutsModal";
import { Sidebar, type ActiveTab } from "./components/ui/Sidebar";
import { TaskBoard } from "./components/ui/TaskBoard";
import { TaskDetailModal, type TaskDetailItem } from "./components/ui/TaskDetailModal";
import { TaskToastContainer } from "./components/ui/TaskToastContainer";
import { WelcomeOnboardingCard } from "./components/ui/WelcomeOnboardingCard";
import { WorkspaceExplorer } from "./components/ui/WorkspaceExplorer";
import { apiFetch } from "./lib/api";
import { useEventSocket } from "./hooks/useEventSocket";
import { AgentDevPanel } from "./scene/agents/AgentDevPanel";
import { OfficeScene } from "./scene/OfficeScene";
import { useAuthStore } from "./stores/authStore";
import { useEventStore } from "./stores/eventStore";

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
  const invalidCount = useEventStore((s) => s.invalidCount);
  const clearEvents = useEventStore((s) => s.clearEvents);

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
                <OfficeScene />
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
            )}

            {activeTab === "files" && <WorkspaceExplorer />}

            {activeTab === "costs" && (
              <CostDashboard
                onInspectTask={(taskId) => {
                  void handleInspectToastTask(taskId);
                }}
              />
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
