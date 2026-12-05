import { ArrowRight, Folder, Send, SlidersHorizontal, Sparkles, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { apiFetch } from "../../lib/api";
import { AGENT_PROFILES } from "../../scene/agents/agentStore";

interface TaskTemplate {
  label: string;
  title: string;
  description: string;
  priority: "normal" | "important";
  tokenBudget: number;
}

const TASK_TEMPLATES: readonly TaskTemplate[] = [
  {
    label: "Tạo Trang Giới Thiệu Web",
    title: "Tạo trang Landing Page",
    description: "Tạo một trang web giới thiệu hiện đại, đẹp mắt và tương thích điện thoại.",
    priority: "normal",
    tokenBudget: 40_000,
  },
  {
    label: "Tra cứu & Lập Báo Cáo",
    title: "Tra cứu & Tổng hợp thông tin",
    description:
      "Tìm kiếm thông tin mới nhất về chủ đề yêu cầu, trích dẫn nguồn rõ ràng và trình bày thành báo cáo dễ đọc.",
    priority: "normal",
    tokenBudget: 30_000,
  },
  {
    label: "Viết Kế Hoạch / Nội Dung",
    title: "Lập kế hoạch & Soạn nội dung",
    description:
      "Xây dựng kế hoạch chi tiết, nội dung truyền thông hoặc tài liệu trình bày rõ ràng theo yêu cầu.",
    priority: "normal",
    tokenBudget: 40_000,
  },
  {
    label: "Chiến Lược (Họp Manager)",
    title: "Đánh giá & Lập kế hoạch tổng thể",
    description:
      "Họp nhóm cùng Manager để phân tích yêu cầu, đánh giá rủi ro và lập tài liệu triển khai chi tiết.",
    priority: "important",
    tokenBudget: 60_000,
  },
];

const BUDGET_PRESETS: readonly { label: string; sub: string; value: number }[] = [
  { label: "Gọn nhẹ", sub: "Tác vụ nhanh", value: 20_000 },
  { label: "Tiêu chuẩn", sub: "Phổ biến nhất", value: 40_000 },
  { label: "Chuyên sâu", sub: "Nội dung dài", value: 80_000 },
];

const SEARCH_KEYWORDS_RE =
  /\b(search|research|lookup|find|investigate|compare|trend|trends|news|price|prices)\b|tìm kiếm|tìm hiểu|tra cứu|nghiên cứu|tổng hợp|so sánh|giá vàng|tin tức|mới nhất|xu hướng/i;

const EXPLICIT_PATH_OVERRIDE_RE =
  /(?:^|[\s"'`([,])([a-zA-Z0-9._-]+\/[a-zA-Z0-9._/-]+)|thư mục gốc|root folder|root dir|lưu vào thư mục|lưu ở thư mục|lưu tại thư mục|save (?:in|to|into) (?:folder|dir|directory)/i;

function sanitizeFolderPreview(rawTitle: string): string {
  const cleaned = rawTitle
    .replace(/[/\\:*?"<>|\0]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\.+|\.+$/g, "")
    .trim()
    .slice(0, 80)
    .trim();
  if (!cleaned || cleaned.toLowerCase() === "users") return "";
  return cleaned;
}

export interface NewTaskCreatedOptions {
  watchInOffice: boolean;
}

interface NewTaskModalProps {
  open: boolean;
  onClose: () => void;
  onCreated?: (options: NewTaskCreatedOptions) => void;
}

export function NewTaskModal({ open, onClose, onCreated }: NewTaskModalProps) {
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<"normal" | "important">("normal");
  const [tokenBudget, setTokenBudget] = useState(40_000);
  const [showAdvancedBudget, setShowAdvancedBudget] = useState(false);
  const [watchInOffice, setWatchInOffice] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem("agent-office.watchInOfficeAfterCreate") === "1";
    } catch {
      return false;
    }
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);

  const toggleWatchInOffice = (checked: boolean) => {
    setWatchInOffice(checked);
    try {
      window.localStorage.setItem("agent-office.watchInOfficeAfterCreate", checked ? "1" : "0");
    } catch {
      // Ignore storage errors
    }
  };

  const submitTask = useCallback(async () => {
    if (!title.trim() || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const response = await apiFetch("/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          priority,
          tokenBudget,
        }),
      });
      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        throw new Error(body.error ?? "Không thể tạo tác vụ");
      }
      setTitle("");
      setDescription("");
      setSelectedTemplate(null);
      onCreated?.({ watchInOffice });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đã xảy ra lỗi");
    } finally {
      setSubmitting(false);
    }
  }, [title, description, priority, tokenBudget, submitting, watchInOffice, onCreated, onClose]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
        return;
      }
      if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
        event.preventDefault();
        void submitTask();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose, submitTask]);

  const folderPreview = useMemo(() => sanitizeFolderPreview(title), [title]);
  const hasCustomPath = useMemo(() => EXPLICIT_PATH_OVERRIDE_RE.test(description), [description]);

  const expectedPipeline = useMemo(() => {
    const needResearch = SEARCH_KEYWORDS_RE.test(`${title} ${description}`);
    const ids: string[] = [];
    if (priority === "important") ids.push("director");
    ids.push("planner");
    if (needResearch) ids.push("research");
    ids.push("coder", "reviewer");
    return ids
      .map((id) => AGENT_PROFILES.find((a) => a.id === id))
      .filter((a): a is NonNullable<typeof a> => Boolean(a));
  }, [title, description, priority]);

  // Blended estimate (~$0.30 / 1M tokens for Gemini Flash tier)
  const estimatedMaxUsd = (tokenBudget / 1_000_000) * 0.3;

  if (!open) return null;

  const handleSubmit = (event: React.FormEvent): void => {
    event.preventDefault();
    void submitTask();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-task-modal-title"
      className="animate-fade-in fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
    >
      <div className="animate-scale-in max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-800 bg-[#1A212C] p-5 text-slate-100 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="new-task-modal-title" className="text-base font-bold">
            Giao việc mới cho AI Agent
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại giao việc"
            className="rounded-lg border border-slate-700 bg-[#0F141B] p-1.5 text-slate-400 hover:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#4C8DF6]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-3 rounded-lg border border-rose-500/40 bg-rose-950/50 px-3 py-2 text-xs text-rose-200"
          >
            {error}
          </div>
        )}

        {/* 2x2 Quick Templates */}
        <div className="mb-4">
          <div className="mb-1.5 flex items-center gap-1 text-[11px] font-medium text-slate-400">
            <Sparkles className="h-3 w-3 text-[#4C8DF6]" aria-hidden="true" />
            <span>Mẫu giao việc nhanh:</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {TASK_TEMPLATES.map((tpl) => {
              const active = selectedTemplate === tpl.label;
              return (
                <button
                  key={tpl.label}
                  type="button"
                  onClick={() => {
                    setSelectedTemplate(tpl.label);
                    setTitle(tpl.title);
                    setDescription(tpl.description);
                    setPriority(tpl.priority);
                    setTokenBudget(tpl.tokenBudget);
                  }}
                  className={`rounded-xl border px-3 py-2 text-left text-[11px] font-medium transition ${
                    active
                      ? "border-[#4C8DF6] bg-[#4C8DF6]/15 text-[#7eb2ff]"
                      : "border-slate-700/80 bg-[#0F141B] text-slate-300 hover:border-slate-500 hover:text-white"
                  }`}
                >
                  {tpl.label}
                </button>
              );
            })}
          </div>
        </div>

        <form ref={formRef} onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="task-title" className="mb-1.5 block text-xs font-medium text-slate-300">
              Tiêu đề công việc
            </label>
            <input
              id="task-title"
              type="text"
              required
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
              }}
              placeholder="Ví dụ: Tạo Landing Spa"
              className="w-full rounded-xl border border-slate-700 bg-[#0F141B] px-3 py-2 text-sm text-slate-100 outline-none focus:border-[#4C8DF6] focus:ring-1 focus:ring-[#4C8DF6]"
            />
            {(folderPreview || hasCustomPath) && (
              <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-400">
                <Folder className="h-3 w-3 shrink-0 text-[#F59E0B]" aria-hidden="true" />
                {hasCustomPath ? (
                  <span>Lưu theo đường dẫn tùy chỉnh trong mô tả</span>
                ) : (
                  <span className="truncate">
                    Lưu tự động vào:{" "}
                    <span className="font-mono text-slate-200">{folderPreview}/</span>
                  </span>
                )}
              </div>
            )}
          </div>

          <div>
            <label htmlFor="task-desc" className="mb-1.5 block text-xs font-medium text-slate-300">
              Mô tả chi tiết (tuỳ chọn)
            </label>
            <textarea
              id="task-desc"
              rows={3}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
              }}
              placeholder="Yêu cầu cụ thể hoặc đường dẫn thư mục riêng nếu muốn ghi đè..."
              className="w-full rounded-xl border border-slate-700 bg-[#0F141B] px-3 py-2 text-sm text-slate-100 outline-none focus:border-[#4C8DF6] focus:ring-1 focus:ring-[#4C8DF6]"
            />
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-slate-300">Mức độ ưu tiên</span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setPriority("normal");
                }}
                className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
                  priority === "normal"
                    ? "border-[#4C8DF6] bg-[#4C8DF6]/15 text-[#4C8DF6]"
                    : "border-slate-700 bg-[#0F141B] text-slate-300 hover:border-slate-600"
                }`}
              >
                Bình thường
              </button>
              <button
                type="button"
                onClick={() => {
                  setPriority("important");
                }}
                className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
                  priority === "important"
                    ? "border-[#F59E0B] bg-[#F59E0B]/15 text-[#F59E0B]"
                    : "border-slate-700 bg-[#0F141B] text-slate-300 hover:border-slate-600"
                }`}
              >
                Quan trọng (Manager)
              </button>
            </div>
          </div>

          {/* Expected agent pipeline preview */}
          <div className="rounded-xl border border-slate-800 bg-[#0F141B]/70 px-3 py-2">
            <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Đội ngũ dự kiến tham gia
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {expectedPipeline.map((agent, idx) => (
                <div key={`${agent.id}-${String(idx)}`} className="flex items-center gap-1.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-800 bg-[#1A212C] px-2 py-0.5 text-[11px] font-medium text-slate-200">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: agent.color }}
                      aria-hidden="true"
                    />
                    <span>{agent.name}</span>
                  </span>
                  {idx < expectedPipeline.length - 1 && (
                    <ArrowRight className="h-3 w-3 text-slate-600" aria-hidden="true" />
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Processing depth presets + optional advanced token slider */}
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs text-slate-300">
              <span>Mức độ xử lý</span>
              <button
                type="button"
                onClick={() => {
                  setShowAdvancedBudget((v) => !v);
                }}
                className="inline-flex items-center gap-1 text-[11px] text-slate-400 transition hover:text-[#4C8DF6]"
              >
                <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
                <span>
                  {showAdvancedBudget
                    ? "Ẩn nâng cao"
                    : `Tùy chỉnh (~$${estimatedMaxUsd.toFixed(3)})`}
                </span>
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {BUDGET_PRESETS.map((preset) => {
                const active = tokenBudget === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => {
                      setTokenBudget(preset.value);
                    }}
                    className={`rounded-xl border px-2 py-1.5 text-center transition ${
                      active
                        ? "border-[#4C8DF6] bg-[#4C8DF6]/15 text-[#4C8DF6]"
                        : "border-slate-800 bg-[#0F141B] text-slate-300 hover:border-slate-700 hover:text-white"
                    }`}
                  >
                    <div className="text-[11px] font-semibold">{preset.label}</div>
                    <div className="text-[10px] opacity-75">{preset.sub}</div>
                  </button>
                );
              })}
            </div>
            {showAdvancedBudget && (
              <div className="mt-2.5 rounded-xl border border-slate-800 bg-[#0F141B] p-2.5">
                <div className="mb-1 flex items-center justify-between text-[11px] text-slate-400">
                  <span>Giới hạn Token tối đa</span>
                  <span className="font-mono text-[#4C8DF6]">
                    {tokenBudget.toLocaleString("en-US")} (~${estimatedMaxUsd.toFixed(3)})
                  </span>
                </div>
                <input
                  id="task-budget"
                  type="range"
                  min={5000}
                  max={100000}
                  step={5000}
                  value={tokenBudget}
                  onChange={(e) => {
                    setTokenBudget(Number(e.target.value));
                  }}
                  aria-label="Ngân sách Token tối đa"
                  className="w-full accent-[#4C8DF6]"
                />
              </div>
            )}
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={watchInOffice}
              onChange={(e) => {
                toggleWatchInOffice(e.target.checked);
              }}
              className="h-3.5 w-3.5 rounded accent-[#4C8DF6]"
            />
            <span>Xem trực tiếp trên Văn phòng 3D sau khi giao</span>
          </label>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 bg-[#0F141B] px-4 py-2 text-xs font-medium text-slate-300 hover:text-white focus:outline-none focus:ring-2 focus:ring-slate-500"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting || !title.trim()}
              className="flex items-center gap-2 rounded-xl bg-[#4C8DF6] px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-[#6aa1fa] focus:outline-none focus:ring-2 focus:ring-[#4C8DF6] disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{submitting ? "Đang giao..." : "Giao việc"}</span>
              <kbd className="rounded bg-slate-950/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-950/80">
                ⌘↵
              </kbd>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
