import { AlertTriangle, Ban, Plus, RefreshCw, RotateCcw, Search, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch } from "../../lib/api";
import { AGENT_PROFILES } from "../../scene/agents/agentStore";
import { useEventStore, type ConnectionStatus } from "../../stores/eventStore";
import { RetryTaskModal, type RetryableTask } from "./RetryTaskModal";
import { TaskDetailModal, type TaskDetailItem } from "./TaskDetailModal";

interface ApiTask {
  id: string;
  title: string;
  description: string;
  status: "todo" | "running" | "done" | "failed";
  priority?: "normal" | "important";
  assigneeId: string | null;
  tokenBudget: number;
  tokensUsed: number;
}

const COLUMNS: readonly {
  status: ApiTask["status"];
  label: string;
  badgeClass: string;
  accentClass: string;
  emptyHint: string;
}[] = [
    {
      status: "todo",
      label: "Cần làm",
      badgeClass: "bg-slate-700/60 text-slate-200",
      accentClass: "bg-slate-500/70",
      emptyHint: "Chưa có tác vụ chờ",
    },
    {
      status: "running",
      label: "Đang chạy",
      badgeClass: "bg-[#4C8DF6]/20 text-[#4C8DF6]",
      accentClass: "bg-[#4C8DF6]",
      emptyHint: "Không có tác vụ đang chạy",
    },
    {
      status: "done",
      label: "Hoàn thành",
      badgeClass: "bg-[#5BD68A]/20 text-[#5BD68A]",
      accentClass: "bg-[#5BD68A]",
      emptyHint: "Chưa có tác vụ hoàn thành",
    },
    {
      status: "failed",
      label: "Thất bại",
      badgeClass: "bg-rose-500/20 text-rose-300",
      accentClass: "bg-rose-500",
      emptyHint: "Không có tác vụ lỗi",
    },
  ];

interface TaskBoardProps {
  connectionStatus: ConnectionStatus;
  onOpenNewTask: () => void;
  onDuplicateTask?: (task: TaskDetailItem) => void;
  onReplayStart?: () => void;
}

export function TaskBoard({
  connectionStatus,
  onOpenNewTask,
  onDuplicateTask,
  onReplayStart,
}: TaskBoardProps) {
  const [tasks, setTasks] = useState<ApiTask[]>([]);
  const [selectedTask, setSelectedTask] = useState<TaskDetailItem | null>(null);
  const [retryModalTask, setRetryModalTask] = useState<RetryableTask | null>(null);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<"all" | "important">("all");
  const [agentFilter, setAgentFilter] = useState<string>("all");
  const liveTasks = useEventStore((s) => s.tasks);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiFetch("/tasks");
      if (!response.ok) {
        throw new Error("Không thể tải danh sách tác vụ");
      }
      const data = (await response.json()) as { tasks: ApiTask[] };
      setTasks(data.tasks);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi tải dữ liệu");
    } finally {
      setLoading(false);
    }
  }, []);

  const initialLoadRef = useRef(true);

  useEffect(() => {
    if (initialLoadRef.current) {
      initialLoadRef.current = false;
      void loadTasks();
      return;
    }
    const timer = setTimeout(() => {
      void loadTasks();
    }, 300);
    return () => {
      clearTimeout(timer);
    };
  }, [loadTasks, liveTasks]);

  const handleCancel = async (taskId: string) => {
    try {
      await apiFetch(`/tasks/${taskId}/cancel`, { method: "POST" });
      await loadTasks();
    } catch {
      setError("Không thể hủy tác vụ");
    }
  };

  const handleRetryConfirm = async (taskId: string, extraTokens: number) => {
    const res = await apiFetch(`/tasks/${taskId}/retry`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ extraTokens }),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      throw new Error(data?.error ?? "Không thể thử lại tác vụ");
    }
    await loadTasks();
  };

  const handleDelete = async (taskId: string) => {
    setDeletingId(taskId);
    setError(null);
    try {
      const res = await apiFetch(`/tasks/${taskId}`, { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error ?? "Không thể xóa tác vụ");
      }
      await loadTasks();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể xóa tác vụ");
    } finally {
      setDeletingId(null);
    }
  };

  const handleFollowUp = async (taskId: string, instruction: string) => {
    const res = await apiFetch(`/tasks/${taskId}/followup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ instruction }),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      throw new Error(data?.error ?? "Không thể gửi yêu cầu chỉnh sửa tiếp");
    }
    await loadTasks();
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const hasActiveFilters =
    normalizedQuery.length > 0 || priorityFilter !== "all" || agentFilter !== "all";
  const filteredTasks = tasks.filter((task) => {
    if (priorityFilter === "important" && task.priority !== "important") return false;
    if (agentFilter !== "all" && task.assigneeId !== agentFilter) return false;
    if (normalizedQuery) {
      const hay = `${task.title} ${task.description}`.toLowerCase();
      if (!hay.includes(normalizedQuery)) return false;
    }
    return true;
  });

  return (
    <section className="flex h-full flex-col overflow-hidden bg-[#0F141B] p-6 text-slate-100">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Bảng công việc</h2>
          <p className="text-xs text-slate-400">
            Theo dõi tiến độ xử lý của nhóm AI Agent theo thời gian thực.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              void loadTasks();
            }}
            className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#1A212C] px-3 py-2 text-xs font-medium text-slate-200 hover:border-[#4C8DF6] focus:outline-none focus:ring-2 focus:ring-[#4C8DF6]"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Làm mới</span>
          </button>
          <button
            type="button"
            onClick={onOpenNewTask}
            className="flex items-center gap-1.5 rounded-xl bg-[#4C8DF6] px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-[#6aa1fa] focus:outline-none focus:ring-2 focus:ring-[#4C8DF6]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Giao việc mới</span>
          </button>
        </div>
      </div>

      {/* Search & filter bar */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
            }}
            placeholder="Tìm kiếm tác vụ theo tiêu đề hoặc mô tả..."
            aria-label="Tìm kiếm tác vụ"
            className="w-full rounded-xl border border-slate-800 bg-[#1A212C] py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder-slate-500 focus:border-[#4C8DF6] focus:outline-none"
          />
        </div>

        <div className="flex items-center rounded-xl border border-slate-800 bg-[#1A212C] p-0.5 text-xs">
          <button
            type="button"
            onClick={() => {
              setPriorityFilter("all");
            }}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${priorityFilter === "all"
                ? "bg-[#4C8DF6] text-slate-950"
                : "text-slate-300 hover:text-white"
              }`}
          >
            Tất cả
          </button>
          <button
            type="button"
            onClick={() => {
              setPriorityFilter("important");
            }}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${priorityFilter === "important"
                ? "bg-[#F59E0B] text-slate-950"
                : "text-slate-300 hover:text-white"
              }`}
          >
            Quan trọng
          </button>
        </div>

        <select
          value={agentFilter}
          onChange={(e) => {
            setAgentFilter(e.target.value);
          }}
          aria-label="Lọc theo nhân sự phụ trách"
          className="rounded-xl border border-slate-800 bg-[#1A212C] px-3 py-1.5 text-xs text-slate-200 focus:border-[#4C8DF6] focus:outline-none"
        >
          <option value="all">Tất cả nhân sự</option>
          {AGENT_PROFILES.map((agent) => (
            <option key={agent.id} value={agent.id}>
              {agent.name}
            </option>
          ))}
        </select>

        {hasActiveFilters && (
          <>
            <span className="font-mono text-[11px] text-slate-400">
              Hiển thị {filteredTasks.length}/{tasks.length}
            </span>
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setPriorityFilter("all");
                setAgentFilter("all");
              }}
              className="flex items-center gap-1 rounded-xl border border-slate-700 bg-[#1A212C] px-2.5 py-1.5 text-[11px] text-slate-300 hover:border-rose-500/50 hover:text-rose-300"
            >
              <X className="h-3 w-3" aria-hidden="true" />
              <span>Xóa lọc</span>
            </button>
          </>
        )}
      </div>

      {connectionStatus === "disconnected" && (
        <div
          role="status"
          className="mb-4 flex items-center gap-2 rounded-xl border border-[#F08A5D]/40 bg-[#F08A5D]/10 px-4 py-2.5 text-xs text-[#F08A5D]"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Mất kết nối WebSocket — đang tự động kết nối lại...</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-xs text-rose-200"
        >
          {error}
        </div>
      )}

      {loading && tasks.length === 0 ? (
        <div className="grid flex-1 grid-cols-1 gap-4 md:grid-cols-4">
          {COLUMNS.map((col) => (
            <div
              key={col.status}
              className="animate-pulse rounded-2xl border border-slate-800 bg-[#1A212C] p-4"
            >
              <div className="mb-3 h-4 w-24 rounded bg-slate-700" />
              <div className="h-20 rounded-xl bg-slate-800/70" />
            </div>
          ))}
        </div>
      ) : tasks.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-[#1A212C]/50 p-8 text-center">
          <p className="text-sm font-medium text-slate-300">Chưa có tác vụ nào được giao</p>
          <p className="mt-1 text-xs text-slate-500">
            Nhấn &ldquo;Giao việc mới&rdquo; để đội ngũ AI Agent bắt đầu làm việc.
          </p>
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto md:grid-cols-4 md:overflow-hidden">
          {COLUMNS.map((col) => {
            const colTasks = filteredTasks.filter((t) => t.status === col.status);
            return (
              <div
                key={col.status}
                className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-slate-800 bg-[#1A212C]"
              >
                <div className={`h-1 w-full shrink-0 ${col.accentClass}`} aria-hidden="true" />
                <div className="flex min-h-0 flex-1 flex-col p-3.5">
                  <div className="mb-3 flex shrink-0 items-center justify-between">
                    <span className="text-xs font-semibold text-slate-200">{col.label}</span>
                    <span className={`rounded-full px-2 py-0.5 font-mono text-[11px] ${col.badgeClass}`}>
                      {colTasks.length}
                    </span>
                  </div>

                  <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto pr-1">
                    {colTasks.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-800/90 bg-[#0F141B]/40 px-3 py-6 text-center text-[11px] text-slate-500">
                        {col.emptyHint}
                      </div>
                    ) : (
                      colTasks.map((task) => {
                        const agentProfile = AGENT_PROFILES.find((a) => a.id === task.assigneeId);
                        const tokenPct =
                          task.tokenBudget > 0
                            ? Math.min(100, Math.round((task.tokensUsed / task.tokenBudget) * 100))
                            : 0;
                        const barColor =
                          tokenPct >= 90
                            ? "bg-rose-500"
                            : tokenPct >= 75
                              ? "bg-[#F59E0B]"
                              : "bg-[#4C8DF6]";

                        return (
                          <div
                            key={task.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => {
                              setSelectedTask(task);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                setSelectedTask(task);
                              }
                            }}
                            className={`cursor-pointer rounded-xl border bg-[#0F141B] p-3 text-xs transition hover:border-[#4C8DF6] focus:outline-none focus:ring-2 focus:ring-[#4C8DF6] ${task.status === "running"
                                ? "border-[#4C8DF6]/45 shadow-sm shadow-[#4C8DF6]/10"
                                : "border-slate-800"
                              }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-start gap-1.5 font-semibold text-slate-100">
                                {task.status === "running" && (
                                  <span
                                    className="mt-1 h-2 w-2 shrink-0 animate-pulse rounded-full bg-[#4C8DF6]"
                                    aria-hidden="true"
                                  />
                                )}
                                <span>{task.title}</span>
                              </div>
                              {task.priority === "important" && (
                                <span className="shrink-0 rounded bg-[#F59E0B]/20 px-1.5 py-0.5 text-[10px] font-semibold text-[#F59E0B]">
                                  Quan trọng
                                </span>
                              )}
                            </div>
                            {task.description && (
                              <p className="mt-1 line-clamp-2 text-[11px] text-slate-400">
                                {task.description}
                              </p>
                            )}
                            <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-400">
                              <span className="flex items-center gap-1.5">
                                {agentProfile ? (
                                  <>
                                    <span
                                      className="h-2 w-2 shrink-0 rounded-full"
                                      style={{ backgroundColor: agentProfile.color }}
                                      aria-hidden="true"
                                    />
                                    <span className="font-medium text-slate-300">
                                      {agentProfile.name}
                                    </span>
                                  </>
                                ) : (
                                  <span>{task.assigneeId ?? "Chờ phân công"}</span>
                                )}
                              </span>
                              <span className="font-mono text-[10px]">
                                {task.tokensUsed.toLocaleString("en-US")}/
                                {task.tokenBudget.toLocaleString("en-US")}
                              </span>
                            </div>
                            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800/90">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                                style={{ width: `${String(tokenPct)}%` }}
                              />
                            </div>
                            {task.status === "running" && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleCancel(task.id);
                                }}
                                className="mt-2 flex w-full items-center justify-center gap-1 rounded-lg border border-rose-500/40 bg-rose-950/40 py-1 text-[11px] text-rose-300 hover:bg-rose-950/70 focus:outline-none focus:ring-2 focus:ring-rose-500"
                              >
                                <Ban className="h-3 w-3" aria-hidden="true" />
                                <span>Hủy tác vụ</span>
                              </button>
                            )}
                            {task.status === "done" && (
                              <button
                                type="button"
                                disabled={deletingId === task.id}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleDelete(task.id);
                                }}
                                aria-label="Xóa tác vụ đã hoàn thành"
                                className="mt-2 flex w-full items-center justify-center gap-1 rounded-lg border border-slate-700 bg-[#1A212C] py-1 text-[11px] font-medium text-slate-300 hover:border-rose-500/50 hover:bg-rose-950/40 hover:text-rose-300 focus:outline-none focus:ring-2 focus:ring-rose-500 disabled:opacity-50"
                              >
                                <Trash2 className="h-3 w-3" aria-hidden="true" />
                                <span>{deletingId === task.id ? "Đang xóa..." : "Xóa"}</span>
                              </button>
                            )}
                            {task.status === "failed" && (
                              <div className="mt-2 flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setRetryModalTask(task);
                                  }}
                                  className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 py-1 text-[11px] font-medium text-amber-300 hover:bg-amber-500/25 focus:outline-none focus:ring-2 focus:ring-amber-500"
                                >
                                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                                  <span>Thử lại</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={deletingId === task.id}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void handleDelete(task.id);
                                  }}
                                  aria-label="Xóa tác vụ thất bại"
                                  className="flex items-center justify-center gap-1 rounded-lg border border-rose-500/40 bg-rose-950/40 px-2.5 py-1 text-[11px] font-medium text-rose-300 hover:bg-rose-950/70 focus:outline-none focus:ring-2 focus:ring-rose-500 disabled:opacity-50"
                                >
                                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                                  <span>Xóa</span>
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <TaskDetailModal
        task={selectedTask}
        onClose={() => {
          setSelectedTask(null);
        }}
        onReplayStart={onReplayStart}
        onRetry={() => {
          if (selectedTask) setRetryModalTask(selectedTask);
        }}
        onDelete={handleDelete}
        onFollowUp={handleFollowUp}
        onDuplicate={onDuplicateTask}
      />

      <RetryTaskModal
        task={retryModalTask}
        onClose={() => {
          setRetryModalTask(null);
        }}
        onConfirm={handleRetryConfirm}
      />
    </section>
  );
}
