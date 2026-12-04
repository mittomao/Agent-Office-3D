import type { EventEnvelope } from "@agent-office/protocol";
import { FileText, MessageSquare, Play, RotateCcw, Trash2, Wrench, X } from "lucide-react";
import { useEffect, useState } from "react";
import { apiFetch } from "../../lib/api";
import { useReplayStore } from "../../stores/replayStore";

export interface TaskDetailItem {
  id: string;
  title: string;
  description: string;
  status: "todo" | "running" | "done" | "failed";
  assigneeId: string | null;
  tokenBudget: number;
  tokensUsed: number;
}

interface TaskDetailModalProps {
  task: TaskDetailItem | null;
  onClose: () => void;
  onReplayStart?: () => void;
  onRetry?: (taskId: string) => Promise<void> | void;
  onDelete?: (taskId: string) => Promise<void> | void;
}

export function TaskDetailModal({
  task,
  onClose,
  onReplayStart,
  onRetry,
  onDelete,
}: TaskDetailModalProps) {
  const [events, setEvents] = useState<EventEnvelope[]>([]);
  const [files, setFiles] = useState<string[]>([]);
  const [selectedFile, setSelectedFile] = useState<{ path: string; content: string } | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!task) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [task, onClose]);

  useEffect(() => {
    if (!task) return;
    let active = true;
    setLoading(true);
    setSelectedFile(null);

    void Promise.all([
      apiFetch(`/tasks/${task.id}/events`).then((r) => r.json() as Promise<{ events: EventEnvelope[] }>),
      apiFetch("/workspace/files").then((r) => r.json() as Promise<{ files: string[] }>),
    ])
      .then(([evData, fileData]) => {
        if (!active) return;
        setEvents(evData.events);
        setFiles(fileData.files);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [task]);

  if (!task) return null;

  const handlePreviewFile = async (filePath: string) => {
    const res = await apiFetch(`/workspace/file?path=${encodeURIComponent(filePath)}`);
    if (!res.ok) return;
    const data = (await res.json()) as { path: string; content: string };
    setSelectedFile(data);
  };

  const sayEvents = events.filter((e) => e.event.type === "agent.say");
  const toolEvents = events.filter((e) => e.event.type === "tool.call");

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-detail-title"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col rounded-2xl border border-slate-800 bg-[#1A212C] p-5 text-slate-100 shadow-2xl">
        <div className="mb-4 flex items-start justify-between gap-4 border-b border-slate-800 pb-3">
          <div>
            <h2 id="task-detail-title" className="text-base font-bold">
              {task.title}
            </h2>
            {task.description && (
              <p className="mt-1 text-xs text-slate-400">{task.description}</p>
            )}
            <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-slate-400">
              <span className="rounded bg-[#0F141B] px-2 py-0.5 font-mono">{task.id}</span>
              <span className="rounded bg-[#0F141B] px-2 py-0.5">
                Phụ trách: {task.assigneeId ?? "Chưa phân công"}
              </span>
              <span className="rounded bg-[#0F141B] px-2 py-0.5 font-mono">
                Token: {task.tokensUsed}/{task.tokenBudget}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {task.status === "failed" && onRetry && (
              <button
                type="button"
                onClick={() => {
                  void Promise.resolve(onRetry(task.id)).then(() => {
                    onClose();
                  });
                }}
                className="flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/25"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Thử lại</span>
              </button>
            )}
            {(task.status === "failed" || task.status === "done") && onDelete && (
              <button
                type="button"
                onClick={() => {
                  void Promise.resolve(onDelete(task.id)).then(() => {
                    onClose();
                  });
                }}
                className="flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-950/40 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-950/70"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Xóa</span>
              </button>
            )}
            {events.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  useReplayStore.getState().startReplay(task.title, events);
                  onClose();
                  onReplayStart?.();
                }}
                className="flex items-center gap-1.5 rounded-xl bg-[#4C8DF6] px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-[#6BA1FA]"
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Phát lại trên 3D</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng chi tiết tác vụ"
              className="rounded-lg border border-slate-700 bg-[#0F141B] p-1.5 text-slate-400 hover:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#4C8DF6]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto md:grid-cols-2">
          {/* Left: Agent outputs & tool calls */}
          <div className="space-y-4">
            <div>
              <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                <MessageSquare className="h-3.5 w-3.5 text-[#5BD68A]" aria-hidden="true" />
                <span>Kết quả từ các Agent</span>
              </h3>
              {loading ? (
                <div className="rounded-xl border border-slate-800 bg-[#0F141B] p-3 text-xs text-slate-400">
                  Đang tải kết quả...
                </div>
              ) : sayEvents.length === 0 ? (
                <div className="rounded-xl border border-slate-800 bg-[#0F141B] p-3 text-xs text-slate-400">
                  Chưa có phản hồi nào.
                </div>
              ) : (
                <div className="space-y-2">
                  {sayEvents.map((env) => {
                    if (env.event.type !== "agent.say") return null;
                    const isErrorMsg =
                      env.event.text.startsWith("Token budget exceeded:") ||
                      env.event.text.startsWith("Đã vượt hạn mức token") ||
                      env.event.text.startsWith("Task was cancelled") ||
                      env.event.text.startsWith("Lỗi thực thi:") ||
                      env.event.text.startsWith('{"error":');
                    return (
                      <div
                        key={env.id}
                        className={`rounded-xl border p-3 text-xs ${
                          isErrorMsg
                            ? "border-rose-500/40 bg-rose-950/30"
                            : "border-slate-800 bg-[#0F141B]"
                        }`}
                      >
                        <div
                          className={`mb-1 font-semibold capitalize ${
                            isErrorMsg ? "text-rose-400" : "text-[#4C8DF6]"
                          }`}
                        >
                          {isErrorMsg ? `Lỗi tại ${env.event.agentId}` : env.event.agentId}
                        </div>
                        <p
                          className={`whitespace-pre-wrap leading-relaxed ${
                            isErrorMsg ? "text-rose-200" : "text-slate-200"
                          }`}
                        >
                          {env.event.text}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div>
              <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                <Wrench className="h-3.5 w-3.5 text-[#F08A5D]" aria-hidden="true" />
                <span>Các bước thực thi ({toolEvents.length})</span>
              </h3>
              <div className="space-y-1.5">
                {toolEvents.map((env) =>
                  env.event.type === "tool.call" ? (
                    <div
                      key={env.id}
                      className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#0F141B] px-3 py-1.5 text-[11px]"
                    >
                      <span className="font-mono text-slate-200">
                        {env.event.agentId} · {env.event.tool}
                      </span>
                      <span
                        className={
                          env.event.status === "start" ? "text-[#F08A5D]" : "text-[#5BD68A]"
                        }
                      >
                        {env.event.status}
                      </span>
                    </div>
                  ) : null,
                )}
              </div>
            </div>
          </div>

          {/* Right: Workspace files + preview */}
          <div className="flex flex-col">
            <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
              <FileText className="h-3.5 w-3.5 text-[#8B5CF6]" aria-hidden="true" />
              <span>Tệp trong Workspace ({files.length})</span>
            </h3>
            <div className="mb-3 flex flex-wrap gap-1.5">
              {files.length === 0 ? (
                <span className="text-xs text-slate-500">Chưa có tệp nào.</span>
              ) : (
                files
                  .filter((f) => !f.endsWith("/"))
                  .map((file) => (
                    <button
                      key={file}
                      type="button"
                      onClick={() => {
                        void handlePreviewFile(file);
                      }}
                      className={`rounded-lg border px-2.5 py-1 font-mono text-xs transition ${
                        selectedFile?.path === file
                          ? "border-[#4C8DF6] bg-[#4C8DF6]/15 text-[#4C8DF6]"
                          : "border-slate-700 bg-[#0F141B] text-slate-300 hover:border-slate-500"
                      }`}
                    >
                      {file}
                    </button>
                  ))
              )}
            </div>

            {selectedFile ? (
              <div className="flex-1 overflow-auto rounded-xl border border-slate-800 bg-[#0F141B] p-3">
                <div className="mb-2 font-mono text-[11px] text-[#4C8DF6]">
                  {selectedFile.path}
                </div>
                <pre className="whitespace-pre-wrap font-mono text-xs text-slate-200">
                  {selectedFile.content}
                </pre>
              </div>
            ) : (
              <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-800 bg-[#0F141B]/50 p-4 text-center text-xs text-slate-500">
                Chọn một tệp phía trên để xem nội dung chi tiết.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
