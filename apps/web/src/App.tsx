import { Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { AuthScreen } from "./components/auth/AuthScreen";
import { EventDebugList } from "./components/EventDebugList";
import { AgentDetailPanel } from "./components/ui/AgentDetailPanel";
import { ApprovalBanner } from "./components/ui/ApprovalBanner";
import { CostDashboard } from "./components/ui/CostDashboard";
import { MobileOfficeView } from "./components/ui/MobileOfficeView";
import { NewTaskModal } from "./components/ui/NewTaskModal";
import { OfficeCustomizer } from "./components/ui/OfficeCustomizer";
import { OfficeStatusBar } from "./components/ui/OfficeStatusBar";
import { ReplayControls } from "./components/ui/ReplayControls";
import { Sidebar, type ActiveTab } from "./components/ui/Sidebar";
import { TaskBoard } from "./components/ui/TaskBoard";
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
            setNewTaskOpen(true);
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
          />

          <main className="relative flex-1 overflow-hidden">
            {activeTab === "office" && (
              <>
                <OfficeScene />
                <AgentDevPanel />
                <OfficeCustomizer />
                <ApprovalBanner />
                <ReplayControls />
                <OfficeStatusBar connectionStatus={status} />
              </>
            )}

            {activeTab === "tasks" && (
              <TaskBoard
                connectionStatus={status}
                onOpenNewTask={() => {
                  setNewTaskOpen(true);
                }}
                onReplayStart={() => {
                  setActiveTab("office");
                }}
              />
            )}

            {activeTab === "costs" && <CostDashboard />}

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
                <div className="flex-1 overflow-y-auto pr-1">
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

      <NewTaskModal
        open={newTaskOpen}
        onClose={() => {
          setNewTaskOpen(false);
        }}
        onCreated={() => {
          setActiveTab("tasks");
        }}
      />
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
