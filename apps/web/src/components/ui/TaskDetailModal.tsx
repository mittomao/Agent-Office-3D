import type { EventEnvelope } from "@agent-office/protocol";
import {
  Archive,
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Maximize2,
  MessageSquare,
  Minimize2,
  Play,
  RotateCcw,
  Send,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { apiFetch } from "../../lib/api";
import { useReplayStore } from "../../stores/replayStore";
import { MarkdownPreview } from "./MarkdownPreview";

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
  onFollowUp?: (taskId: string, instruction: string) => Promise<void> | void;
}

export function TaskDetailModal({
  task,
  onClose,
  onReplayStart,
  onRetry,
  onDelete,
  onFollowUp,
}: TaskDetailModalProps) {
  const [events, setEvents] = useState<EventEnvelope[]>([]);
  const [files, setFiles] = useState<string[]>([]);
  const [selectedFile, setSelectedFile] = useState<{ path: string; content: string } | null>(null);
  const [previewMode, setPreviewMode] = useState<"preview" | "code">("preview");
  const [expandedPreview, setExpandedPreview] = useState(false);
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [copied, setCopied] = useState(false);
  const [followUpText, setFollowUpText] = useState("");
  const [submittingFollowUp, setSubmittingFollowUp] = useState(false);
  const [followUpError, setFollowUpError] = useState<string | null>(null);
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
    setCopied(false);
    const lower = data.path.toLowerCase();
    setPreviewMode(
      lower.endsWith(".html") || lower.endsWith(".htm") || lower.endsWith(".md")
        ? "preview"
        : "code",
    );
  };

  const handleCopyFile = async () => {
    if (!selectedFile) return;
    try {
      await navigator.clipboard.writeText(selectedFile.content);
      setCopied(true);
      setTimeout(() => {
        setCopied(false);
      }, 1500);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleDownloadFile = () => {
    if (!selectedFile) return;
    const blob = new Blob([selectedFile.content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = selectedFile.path.split("/").pop() ?? "file.txt";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleOpenHtmlNewTab = () => {
    if (!selectedFile) return;
    const blob = new Blob([selectedFile.content], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank", "noopener,noreferrer");
    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 60_000);
  };

  const handleSubmitFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onFollowUp || !followUpText.trim() || submittingFollowUp) return;
    setSubmittingFollowUp(true);
    setFollowUpError(null);
    try {
      await onFollowUp(task.id, followUpText.trim());
      setFollowUpText("");
      onClose();
    } catch (err) {
      setFollowUpError(err instanceof Error ? err.message : "Không thể gửi yêu cầu chỉnh sửa");
    } finally {
      setSubmittingFollowUp(false);
    }
  };

  const selectedLower = selectedFile?.path.toLowerCase() ?? "";
  const isHtmlFile = selectedLower.endsWith(".html") || selectedLower.endsWith(".htm");
  const isMdFile = selectedLower.endsWith(".md");
  const supportsPreview = isHtmlFile || isMdFile;

  const sayEvents = events.filter((e) => e.event.type === "agent.say");
  const toolEvents = events.filter((e) => e.event.type === "tool.call");

  const workspaceFileSet = new Set(files.filter((f) => !f.endsWith("/")));
  const touchedFilesSet = new Set<string>();

  for (const env of events) {
    if (
      env.event.type === "tool.call" &&
      env.event.tool === "write_file" &&
      env.event.status === "end" &&
      env.event.summary?.startsWith("Đã ghi tệp: ")
    ) {
      const rel = env.event.summary.slice("Đã ghi tệp: ".length).trim();
      if (workspaceFileSet.has(rel)) {
        touchedFilesSet.add(rel);
      }
    } else if (
      env.event.type === "approval.request" &&
      env.event.tool === "write_file" &&
      env.event.status === "approved" &&
      env.event.summary.startsWith("Ghi đè file đã tồn tại: ")
    ) {
      const rel = env.event.summary
        .slice("Ghi đè file đã tồn tại: ".length)
        .trim()
        .replace(/^\/+/, "")
        .replace(/^\.\//, "");
      if (workspaceFileSet.has(rel)) {
        touchedFilesSet.add(rel);
      }
    }
  }

  // Fallback for historical tasks created before write_file summaries included paths
  if (touchedFilesSet.size === 0) {
    const taskCorpus = [
      task.description,
      ...sayEvents.map((e) => (e.event.type === "agent.say" ? e.event.text : "")),
    ].join("\n");
    for (const filePath of workspaceFileSet) {
      if (taskCorpus.includes(filePath)) {
        touchedFilesSet.add(filePath);
      }
    }
  }

  const taskFiles = [...touchedFilesSet].sort();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-detail-title"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col rounded-2xl border border-slate-800 bg-[#1A212C] p-5 text-slate-100 shadow-2xl">
        <div className="mb-4 flex items-start justify-between gap-4 border-b border-slate-800 pb-3">
          <div className="min-w-0 flex-1">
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

          <div className="flex shrink-0 items-center gap-2">
            {task.status === "failed" && onRetry && (
              <button
                type="button"
                onClick={() => {
                  void Promise.resolve(onRetry(task.id)).then(() => {
                    onClose();
                  });
                }}
                className="flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/25"
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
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
                className="flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-rose-500/40 bg-rose-950/40 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-950/70"
              >
                <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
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
                className="flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#4C8DF6] px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-[#6BA1FA]"
              >
                <Play className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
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

          {/* Right: Workspace files changed by this task + preview */}
          <div className="flex flex-col">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                <FileText className="h-3.5 w-3.5 text-[#8B5CF6]" aria-hidden="true" />
                <span>Tệp của tác vụ ({taskFiles.length})</span>
              </h3>
              {taskFiles.length > 0 && (
                <button
                  type="button"
                  disabled={downloadingZip}
                  onClick={() => {
                    void (async () => {
                      setDownloadingZip(true);
                      try {
                        const params = new URLSearchParams({
                          paths: taskFiles.join(","),
                          name: task.id,
                        });
                        const res = await apiFetch(`/workspace/download?${params.toString()}`);
                        if (!res.ok) return;
                        const blob = await res.blob();
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement("a");
                        a.href = url;
                        a.download = `${task.id}.zip`;
                        a.click();
                        URL.revokeObjectURL(url);
                      } finally {
                        setDownloadingZip(false);
                      }
                    })();
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#0F141B] px-2 py-1 text-[11px] font-medium text-slate-200 transition hover:border-[#4C8DF6] hover:text-[#4C8DF6] disabled:opacity-50"
                >
                  <Archive className="h-3 w-3" aria-hidden="true" />
                  <span>{downloadingZip ? "Đang nén..." : "Tải gói (.zip)"}</span>
                </button>
              )}
            </div>
            <div className="mb-3 flex flex-wrap gap-1.5">
              {taskFiles.length === 0 ? (
                <span className="text-xs text-slate-500">
                  Tác vụ này chưa tạo hoặc chỉnh sửa tệp nào.
                </span>
              ) : (
                taskFiles.map((file) => (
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
              <div
                className={
                  expandedPreview
                    ? "fixed inset-4 z-50 flex flex-col overflow-hidden rounded-2xl border border-slate-700 bg-[#0F141B] shadow-2xl"
                    : "flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#0F141B]"
                }
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-3 py-2">
                  <span className="truncate font-mono text-[11px] text-[#4C8DF6]">
                    {selectedFile.path}
                  </span>
                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    {supportsPreview && (
                      <div className="flex rounded-lg border border-slate-700 bg-[#1A212C] p-0.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() => {
                            setPreviewMode("preview");
                          }}
                          className={`flex items-center gap-1 rounded-md px-2 py-0.5 font-medium transition ${
                            previewMode === "preview"
                              ? "bg-[#4C8DF6] text-slate-950"
                              : "text-slate-300 hover:text-white"
                          }`}
                        >
                          <Eye className="h-3 w-3" aria-hidden="true" />
                          <span>Xem trước</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPreviewMode("code");
                          }}
                          className={`flex items-center gap-1 rounded-md px-2 py-0.5 font-medium transition ${
                            previewMode === "code"
                              ? "bg-[#4C8DF6] text-slate-950"
                              : "text-slate-300 hover:text-white"
                          }`}
                        >
                          <Code2 className="h-3 w-3" aria-hidden="true" />
                          <span>Mã nguồn</span>
                        </button>
                      </div>
                    )}
                    {isHtmlFile && (
                      <button
                        type="button"
                        onClick={handleOpenHtmlNewTab}
                        title="Mở trang HTML ở tab mới"
                        className="flex items-center gap-1 rounded-lg border border-slate-700 bg-[#1A212C] px-2 py-1 text-[11px] text-slate-300 hover:border-[#4C8DF6] hover:text-white"
                      >
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        <span>Tab mới</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setExpandedPreview((prev) => !prev);
                      }}
                      title={expandedPreview ? "Thu nhỏ" : "Phóng to toàn màn hình"}
                      className="flex items-center gap-1 rounded-lg border border-slate-700 bg-[#1A212C] px-2 py-1 text-[11px] text-slate-300 hover:border-slate-500 hover:text-white"
                    >
                      {expandedPreview ? (
                        <Minimize2 className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <Maximize2 className="h-3 w-3" aria-hidden="true" />
                      )}
                      <span>{expandedPreview ? "Thu nhỏ" : "Phóng to"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void handleCopyFile();
                      }}
                      title="Sao chép nội dung"
                      className="flex items-center gap-1 rounded-lg border border-slate-700 bg-[#1A212C] px-2 py-1 text-[11px] text-slate-300 hover:border-slate-500 hover:text-white"
                    >
                      {copied ? (
                        <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3 w-3" aria-hidden="true" />
                      )}
                      <span>{copied ? "Đã chép" : "Sao chép"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadFile}
                      title="Tải tệp xuống"
                      className="flex items-center gap-1 rounded-lg border border-slate-700 bg-[#1A212C] px-2 py-1 text-[11px] text-slate-300 hover:border-slate-500 hover:text-white"
                    >
                      <Download className="h-3 w-3" aria-hidden="true" />
                      <span>Tải</span>
                    </button>
                  </div>
                </div>

                <div className="flex-1 overflow-auto p-3">
                  {previewMode === "preview" && isHtmlFile ? (
                    <iframe
                      title={selectedFile.path}
                      sandbox="allow-scripts"
                      srcDoc={selectedFile.content}
                      className={`w-full rounded-lg border border-slate-700 bg-white ${
                        expandedPreview ? "h-full min-h-[75vh]" : "h-[360px]"
                      }`}
                    />
                  ) : previewMode === "preview" && isMdFile ? (
                    <MarkdownPreview content={selectedFile.content} />
                  ) : (
                    <pre className="whitespace-pre-wrap font-mono text-xs text-slate-200">
                      {selectedFile.content}
                    </pre>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-800 bg-[#0F141B]/50 p-4 text-center text-xs text-slate-500">
                Chọn một tệp phía trên để xem nội dung chi tiết.
              </div>
            )}
          </div>
        </div>

        {task.status === "done" && onFollowUp && (
          <form
            onSubmit={(e) => {
              void handleSubmitFollowUp(e);
            }}
            className="mt-4 border-t border-slate-800 pt-3"
          >
            <label
              htmlFor="task-followup-input"
              className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
            >
              Yêu cầu chỉnh sửa tiếp (giao thẳng cho Coder)
            </label>
            <div className="flex gap-2">
              <input
                id="task-followup-input"
                type="text"
                value={followUpText}
                onChange={(e) => {
                  setFollowUpText(e.target.value);
                }}
                placeholder="Ví dụ: Đổi nút đăng nhập sang màu xanh lá và thêm chế độ tối..."
                className="flex-1 rounded-xl border border-slate-700 bg-[#0F141B] px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-[#4C8DF6] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!followUpText.trim() || submittingFollowUp}
                className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#4C8DF6] px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-[#6BA1FA] disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{submittingFollowUp ? "Đang gửi..." : "Chỉnh sửa tiếp"}</span>
              </button>
            </div>
            {followUpError && (
              <p className="mt-1.5 text-[11px] text-rose-400">{followUpError}</p>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
