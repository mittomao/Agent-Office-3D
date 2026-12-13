import type { EventEnvelope } from "@agent-office/protocol";
import {
  Archive,
  Check,
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  CopyPlus,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Maximize2,
  MessageSquare,
  Minimize2,
  Play,
  Printer,
  RotateCcw,
  Send,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { apiFetch } from "../../lib/api";
import { AGENT_PROFILES } from "../../scene/agents/agentStore";
import { useReplayStore } from "../../stores/replayStore";
import { bundleHtmlPreview } from "../../utils/bundleHtmlPreview";
import { copyMarkdownAsRichText, exportDocumentToPdf } from "../../utils/exportDocument";
import { MarkdownPreview } from "./MarkdownPreview";

const TASK_STATUS_BADGE: Record<TaskDetailItem["status"], { label: string; className: string }> = {
  todo: { label: "Cần làm", className: "bg-slate-700/60 text-slate-200" },
  running: { label: "Đang chạy", className: "bg-[#4C8DF6]/20 text-[#4C8DF6]" },
  done: { label: "Hoàn thành", className: "bg-[#5BD68A]/20 text-[#5BD68A]" },
  failed: { label: "Thất bại", className: "bg-rose-500/20 text-rose-300" },
};

function extractTaskFiles(
  events: readonly EventEnvelope[],
  workspaceFiles: readonly string[],
  taskDescription: string,
): string[] {
  const workspaceFileSet = new Set(workspaceFiles);
  const touched = new Set<string>();
  const sayTexts: string[] = [];

  for (const env of events) {
    if (env.event.type === "agent.say") {
      sayTexts.push(env.event.text);
    } else if (
      env.event.type === "tool.call" &&
      env.event.tool === "write_file" &&
      env.event.status === "end" &&
      env.event.summary?.startsWith("Đã ghi tệp: ")
    ) {
      const rel = env.event.summary.slice("Đã ghi tệp: ".length).trim();
      if (workspaceFileSet.has(rel)) touched.add(rel);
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
      if (workspaceFileSet.has(rel)) touched.add(rel);
    }
  }

  if (touched.size === 0) {
    const corpus = [taskDescription, ...sayTexts].join("\n");
    for (const filePath of workspaceFileSet) {
      if (corpus.includes(filePath)) touched.add(filePath);
    }
  }

  return [...touched].sort();
}

function pickPrimaryPreviewFile(taskFiles: readonly string[]): string | null {
  if (taskFiles.length === 0) return null;
  const html = taskFiles.find((f) => {
    const lower = f.toLowerCase();
    return lower.endsWith(".html") || lower.endsWith(".htm");
  });
  if (html) return html;
  const md = taskFiles.find((f) => f.toLowerCase().endsWith(".md"));
  return md ?? taskFiles[0] ?? null;
}

export interface TaskDetailItem {
  id: string;
  title: string;
  description: string;
  status: "todo" | "running" | "done" | "failed";
  priority?: "normal" | "important";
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
  onDuplicate?: (task: TaskDetailItem) => void;
}

export function TaskDetailModal({
  task,
  onClose,
  onReplayStart,
  onRetry,
  onDelete,
  onFollowUp,
  onDuplicate,
}: TaskDetailModalProps) {
  const [events, setEvents] = useState<EventEnvelope[]>([]);
  const [files, setFiles] = useState<string[]>([]);
  const [selectedFile, setSelectedFile] = useState<{ path: string; content: string } | null>(null);
  const [bundledHtml, setBundledHtml] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<"preview" | "code">("preview");
  const [expandedPreview, setExpandedPreview] = useState(false);
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [descExpanded, setDescExpanded] = useState(false);
  const [toolsExpanded, setToolsExpanded] = useState<boolean | null>(null);
  const [copied, setCopied] = useState(false);
  const [copiedRich, setCopiedRich] = useState(false);
  const [followUpText, setFollowUpText] = useState("");
  const [submittingFollowUp, setSubmittingFollowUp] = useState(false);
  const [followUpError, setFollowUpError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setConfirmDelete(false);
    setDescExpanded(false);
    setToolsExpanded(null);
  }, [task?.id]);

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
    const isActive = () => active;
    setLoading(true);
    setSelectedFile(null);

    void Promise.all([
      apiFetch(`/tasks/${task.id}/events`).then((r) => r.json() as Promise<{ events: EventEnvelope[] }>),
      apiFetch("/workspace/files").then((r) => r.json() as Promise<{ files: string[] }>),
    ])
      .then(async ([evData, fileData]) => {
        if (!isActive()) return;
        setEvents(evData.events);
        setFiles(fileData.files);

        const matchedFiles = extractTaskFiles(evData.events, fileData.files, task.description);
        const primary = pickPrimaryPreviewFile(matchedFiles);
        if (!primary) return;
        const fileRes = await apiFetch(`/workspace/file?path=${encodeURIComponent(primary)}`);
        if (!isActive() || !fileRes.ok) return;
        const previewData = (await fileRes.json()) as { path: string; content: string };
        if (!isActive()) return;
        setSelectedFile(previewData);
        const lower = previewData.path.toLowerCase();
        setPreviewMode(
          lower.endsWith(".html") || lower.endsWith(".htm") || lower.endsWith(".md")
            ? "preview"
            : "code",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [task]);

  useEffect(() => {
    if (!selectedFile) {
      setBundledHtml(null);
      return;
    }
    const lower = selectedFile.path.toLowerCase();
    if (!lower.endsWith(".html") && !lower.endsWith(".htm")) {
      setBundledHtml(null);
      return;
    }
    let active = true;
    setBundledHtml(null);
    void bundleHtmlPreview(selectedFile.path, selectedFile.content).then((bundled) => {
      if (active) setBundledHtml(bundled);
    });
    return () => {
      active = false;
    };
  }, [selectedFile]);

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
    const htmlToOpen = bundledHtml ?? selectedFile.content;
    const blob = new Blob([htmlToOpen], { type: "text/html;charset=utf-8" });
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
  const statusBadge = TASK_STATUS_BADGE[task.status];
  const assigneeProfile = AGENT_PROFILES.find((a) => a.id === task.assigneeId);
  const isToolsOpen = toolsExpanded ?? toolEvents.length <= 5;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-detail-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="animate-fade-in fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
    >
      <div className="animate-scale-in flex max-h-[88vh] w-full max-w-3xl flex-col rounded-2xl border border-slate-800 bg-[#1A212C] p-5 text-slate-100 shadow-2xl">
        <div className="mb-4 flex items-start justify-between gap-4 border-b border-slate-800 pb-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="task-detail-title" className="text-base font-bold">
                {task.title}
              </h2>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusBadge.className}`}
              >
                {statusBadge.label}
              </span>
            </div>
            {task.description && (
              <div className="mt-1">
                <p
                  className={`whitespace-pre-wrap break-words text-xs text-slate-400 ${
                    descExpanded ? "max-h-36 overflow-y-auto pr-1" : "line-clamp-3"
                  }`}
                >
                  {task.description}
                </p>
                {(task.description.length > 180 || task.description.includes("\n")) && (
                  <button
                    type="button"
                    onClick={() => {
                      setDescExpanded((prev) => !prev);
                    }}
                    className="mt-1 text-[11px] font-medium text-[#4C8DF6] hover:underline"
                  >
                    {descExpanded ? "Thu gọn mô tả" : "Xem đầy đủ mô tả"}
                  </button>
                )}
              </div>
            )}
            <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-slate-400">
              <span className="rounded bg-[#0F141B] px-2 py-0.5 font-mono">{task.id}</span>
              <span className="inline-flex items-center gap-1.5 rounded bg-[#0F141B] px-2 py-0.5">
                {assigneeProfile && (
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: assigneeProfile.color }}
                    aria-hidden="true"
                  />
                )}
                <span>Phụ trách: {assigneeProfile?.name ?? task.assigneeId ?? "Chưa phân công"}</span>
              </span>
              <span className="rounded bg-[#0F141B] px-2 py-0.5 font-mono">
                Token: {task.tokensUsed.toLocaleString("en-US")}/
                {task.tokenBudget.toLocaleString("en-US")}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {onDuplicate && (
              <button
                type="button"
                onClick={() => {
                  onDuplicate(task);
                  onClose();
                }}
                title="Tạo tác vụ mới với nội dung tương tự"
                className="flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-700 bg-[#0F141B] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-[#4C8DF6] hover:text-[#4C8DF6]"
              >
                <CopyPlus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Nhân bản</span>
              </button>
            )}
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
            {(task.status === "failed" || task.status === "done") &&
              onDelete &&
              (confirmDelete ? (
                <div className="flex items-center gap-1.5 rounded-xl border border-rose-500/50 bg-rose-950/50 px-2.5 py-1 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      void Promise.resolve(onDelete(task.id)).then(() => {
                        onClose();
                      });
                    }}
                    className="font-semibold text-rose-200 hover:text-white"
                  >
                    Xác nhận xóa
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDelete(false);
                    }}
                    className="text-slate-400 hover:text-slate-200"
                  >
                    Hủy
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDelete(true);
                  }}
                  className="flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-rose-500/40 bg-rose-950/40 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-950/70"
                >
                  <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Xóa</span>
                </button>
              ))}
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

        <div className="grid min-h-[240px] flex-1 grid-cols-1 gap-4 overflow-y-auto md:grid-cols-2">
          {/* Left: Agent outputs & tool calls */}
          <div className="min-w-0 space-y-4">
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
                    const sayAgentId = env.event.agentId;
                    const sayProfile = AGENT_PROFILES.find((a) => a.id === sayAgentId);
                    const sayName = sayProfile?.name ?? sayAgentId;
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
                          className={`mb-1.5 flex items-center gap-1.5 font-semibold ${
                            isErrorMsg ? "text-rose-400" : "text-[#4C8DF6]"
                          }`}
                        >
                          {sayProfile && !isErrorMsg && (
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: sayProfile.color }}
                              aria-hidden="true"
                            />
                          )}
                          <span>{isErrorMsg ? `Lỗi tại ${sayName}` : sayName}</span>
                        </div>
                        {isErrorMsg ? (
                          <p className="whitespace-pre-wrap leading-relaxed text-rose-200">
                            {env.event.text}
                          </p>
                        ) : (
                          <div className="text-slate-200">
                            <MarkdownPreview content={env.event.text} />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div>
              <button
                type="button"
                onClick={() => {
                  setToolsExpanded(!isToolsOpen);
                }}
                aria-expanded={isToolsOpen}
                className="mb-2 flex w-full items-center justify-between rounded-lg px-1 py-1 text-left text-xs font-semibold uppercase tracking-wider text-slate-400 transition hover:bg-[#0F141B]/60 hover:text-slate-200"
              >
                <span className="flex items-center gap-1.5">
                  {isToolsOpen ? (
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <Wrench className="h-3.5 w-3.5 text-[#F08A5D]" aria-hidden="true" />
                  <span>Các bước thực thi ({toolEvents.length})</span>
                </span>
                {toolEvents.length > 5 && !isToolsOpen && (
                  <span className="text-[10px] font-normal normal-case text-slate-500">
                    Nhấn để mở
                  </span>
                )}
              </button>
              {isToolsOpen && (
                <div className="space-y-1.5">
                  {toolEvents.map((env) => {
                    if (env.event.type !== "tool.call") return null;
                    const toolAgentId = env.event.agentId;
                    const toolAgent =
                      AGENT_PROFILES.find((a) => a.id === toolAgentId)?.name ?? toolAgentId;
                    return (
                      <div
                        key={env.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#0F141B] px-3 py-1.5 text-[11px]"
                      >
                        <div className="min-w-0">
                          <span className="font-mono text-slate-200">
                            {toolAgent} · {env.event.tool}
                          </span>
                          {env.event.summary && (
                            <p className="truncate text-[10px] text-slate-400">
                              {env.event.summary}
                            </p>
                          )}
                        </div>
                        <span
                          className={`shrink-0 font-medium ${
                            env.event.status === "start" ? "text-[#F08A5D]" : "text-[#5BD68A]"
                          }`}
                        >
                          {env.event.status === "start" ? "Đang chạy" : "Xong"}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right: Workspace files changed by this task + preview */}
          <div className="flex min-w-0 flex-col">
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
                    {supportsPreview && (
                      <button
                        type="button"
                        onClick={() => {
                          exportDocumentToPdf(
                            selectedFile.path,
                            isHtmlFile ? (bundledHtml ?? selectedFile.content) : selectedFile.content,
                            isHtmlFile ? "html" : "markdown",
                          );
                        }}
                        title="Xuất PDF / In chuẩn A4"
                        className="flex items-center gap-1 rounded-lg border border-slate-700 bg-[#1A212C] px-2 py-1 text-[11px] text-slate-300 hover:border-[#4C8DF6] hover:text-white"
                      >
                        <Printer className="h-3 w-3" aria-hidden="true" />
                        <span>PDF</span>
                      </button>
                    )}
                    {isMdFile && (
                      <button
                        type="button"
                        onClick={() => {
                          void copyMarkdownAsRichText(selectedFile.content).then(() => {
                            setCopiedRich(true);
                            setTimeout(() => {
                              setCopiedRich(false);
                            }, 1500);
                          });
                        }}
                        title="Sao chép giữ định dạng để dán vào Word / Google Docs / Gmail"
                        className="flex items-center gap-1 rounded-lg border border-slate-700 bg-[#1A212C] px-2 py-1 text-[11px] text-slate-300 hover:border-[#5BD68A] hover:text-white"
                      >
                        {copiedRich ? (
                          <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                        ) : (
                          <Copy className="h-3 w-3 text-[#5BD68A]" aria-hidden="true" />
                        )}
                        <span>{copiedRich ? "Đã chép" : "Word/Docs"}</span>
                      </button>
                    )}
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
                      srcDoc={bundledHtml ?? selectedFile.content}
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
