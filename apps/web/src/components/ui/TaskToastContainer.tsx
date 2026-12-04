import { AlertCircle, CheckCircle2, ExternalLink, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useEventStore } from "../../stores/eventStore";

interface TaskToastItem {
  id: string;
  taskId: string;
  title: string;
  status: "done" | "failed";
}

interface TaskToastContainerProps {
  onInspectTask: (taskId: string) => void;
}

const TOAST_DURATION_MS = 7000;

export function TaskToastContainer({ onInspectTask }: TaskToastContainerProps) {
  const events = useEventStore((s) => s.events);
  const hasApproval = useEventStore((s) => s.pendingApprovals.length > 0);
  const [toasts, setToasts] = useState<TaskToastItem[]>([]);
  const seenIdsRef = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (seenIdsRef.current === null) {
      seenIdsRef.current = new Set(events.map((e) => e.id));
      return;
    }

    const newlyAdded: TaskToastItem[] = [];
    for (const env of events) {
      if (seenIdsRef.current.has(env.id)) continue;
      seenIdsRef.current.add(env.id);
      if (
        env.event.type === "task.update" &&
        (env.event.status === "done" || env.event.status === "failed")
      ) {
        newlyAdded.push({
          id: env.id,
          taskId: env.event.taskId,
          title: env.event.title,
          status: env.event.status,
        });
      }
    }

    if (newlyAdded.length === 0) return;

    setToasts((prev) => [...newlyAdded, ...prev].slice(0, 3));

    const timers = newlyAdded.map((item) =>
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== item.id));
      }, TOAST_DURATION_MS),
    );

    return () => {
      for (const timer of timers) clearTimeout(timer);
    };
  }, [events]);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className={`fixed right-4 z-30 flex w-80 flex-col gap-2 ${hasApproval ? "top-56" : "top-4"}`}
    >
      {toasts.map((toast) => {
        const isDone = toast.status === "done";
        return (
          <div
            key={toast.id}
            role="status"
            className={`rounded-2xl border bg-[#1A212C]/95 p-3.5 text-slate-100 shadow-2xl backdrop-blur ${
              isDone ? "border-emerald-500/50" : "border-rose-500/50"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2 min-w-0">
                {isDone ? (
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                    aria-hidden="true"
                  />
                ) : (
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0 text-rose-400"
                    aria-hidden="true"
                  />
                )}
                <div className="min-w-0">
                  <div
                    className={`text-[11px] font-bold uppercase tracking-wider ${
                      isDone ? "text-emerald-400" : "text-rose-400"
                    }`}
                  >
                    {isDone ? "Tác vụ hoàn thành" : "Tác vụ thất bại"}
                  </div>
                  <p className="mt-0.5 truncate text-xs font-semibold text-white">{toast.title}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setToasts((prev) => prev.filter((t) => t.id !== toast.id));
                }}
                aria-label="Đóng thông báo"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-2.5 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setToasts((prev) => prev.filter((t) => t.id !== toast.id));
                  onInspectTask(toast.taskId);
                }}
                className="flex items-center gap-1 rounded-lg bg-[#4C8DF6]/20 px-2.5 py-1 text-[11px] font-semibold text-[#4C8DF6] hover:bg-[#4C8DF6]/30"
              >
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                <span>Xem chi tiết</span>
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
