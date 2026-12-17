import type { AgentRole } from "@agent-office/protocol";
import { ArrowRight, Folder, Paperclip, Send, SlidersHorizontal, Sparkles, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { apiFetch } from "../../lib/api";
import { AGENT_PROFILES } from "../../scene/agents/agentStore";

type TemplateCategory = "business" | "marketing" | "office" | "tech";

interface TaskTemplate {
  category: TemplateCategory;
  label: string;
  title: string;
  description: string;
  priority: "normal" | "important";
  tokenBudget: number;
}

const TEMPLATE_CATEGORIES: readonly { id: TemplateCategory; label: string }[] = [
  { id: "business", label: "Kinh doanh" },
  { id: "marketing", label: "Marketing" },
  { id: "office", label: "Văn phòng" },
  { id: "tech", label: "Web & Code" },
];

const TASK_TEMPLATES: readonly TaskTemplate[] = [
  // Kinh doanh
  {
    category: "business",
    label: "Trang giới thiệu dịch vụ",
    title: "Tạo trang giới thiệu dịch vụ",
    description:
      "Tạo một trang web giới thiệu dịch vụ (Spa / Quán ăn / Cửa hàng) hiện đại, có bảng giá, ưu điểm nổi bật và nút liên hệ, tương thích điện thoại.",
    priority: "normal",
    tokenBudget: 40_000,
  },
  {
    category: "business",
    label: "Kịch bản tư vấn & FAQ",
    title: "Kịch bản tư vấn khách hàng & FAQ",
    description:
      "Xây dựng bộ kịch bản chào hỏi, xử lý từ chối phổ biến và danh sách câu hỏi thường gặp (FAQ) rõ ràng, dễ áp dụng cho nhân viên bán hàng.",
    priority: "normal",
    tokenBudget: 30_000,
  },
  {
    category: "business",
    label: "Phân tích đối thủ & bảng giá",
    title: "Phân tích thị trường & đối thủ",
    description:
      "Tra cứu thông tin thị trường mới nhất, so sánh đối thủ, bảng giá tham khảo và đề xuất lợi thế cạnh tranh dưới dạng báo cáo dễ đọc.",
    priority: "normal",
    tokenBudget: 40_000,
  },
  {
    category: "business",
    label: "Chiến lược kinh doanh (Manager)",
    title: "Lập kế hoạch chiến lược kinh doanh",
    description:
      "Họp nhóm cùng Manager để phân tích mục tiêu, đánh giá rủi ro và lập lộ trình triển khai chi tiết theo từng giai đoạn.",
    priority: "important",
    tokenBudget: 60_000,
  },
  // Marketing
  {
    category: "marketing",
    label: "Kế hoạch đăng bài MXH",
    title: "Kế hoạch nội dung Facebook & TikTok",
    description:
      "Lập lịch đăng bài 2 tuần cho Facebook/TikTok gồm chủ đề, tiêu đề thu hút, nội dung chi tiết và gợi ý kêu gọi hành động (CTA).",
    priority: "normal",
    tokenBudget: 40_000,
  },
  {
    category: "marketing",
    label: "Email Marketing / Chào hàng",
    title: "Soạn chuỗi Email Marketing",
    description:
      "Viết chuỗi 3 email giới thiệu sản phẩm, chia sẻ lợi ích và ưu đãi chuyển đổi khách hàng với văn phong tự nhiên, thuyết phục.",
    priority: "normal",
    tokenBudget: 30_000,
  },
  {
    category: "marketing",
    label: "Bài viết Blog chuẩn SEO",
    title: "Viết bài Blog chuẩn SEO",
    description:
      "Tra cứu thông tin thực tế mới nhất và viết bài blog đầy đủ cấu trúc tiêu đề, lời khuyên hữu ích và trích dẫn nguồn rõ ràng.",
    priority: "normal",
    tokenBudget: 40_000,
  },
  {
    category: "marketing",
    label: "Chiến dịch ra mắt (Manager)",
    title: "Kế hoạch chiến dịch ra mắt sản phẩm",
    description:
      "Họp nhóm cùng Manager để xây dựng thông điệp chủ đạo, kênh truyền thông, ngân sách dự kiến và lịch triển khai chiến dịch.",
    priority: "important",
    tokenBudget: 60_000,
  },
  // Văn phòng
  {
    category: "office",
    label: "Tra cứu & Lập báo cáo",
    title: "Tra cứu & Tổng hợp báo cáo",
    description:
      "Tìm kiếm thông tin mới nhất về chủ đề yêu cầu, trích dẫn nguồn rõ ràng và trình bày thành báo cáo có bảng biểu dễ đọc.",
    priority: "normal",
    tokenBudget: 30_000,
  },
  {
    category: "office",
    label: "Tóm tắt & Phân tích tài liệu",
    title: "Tóm tắt & Phân tích tài liệu đính kèm",
    description:
      "Đọc tài liệu đính kèm, trích xuất các điểm trọng tâm, số liệu chính và đề xuất hành động cụ thể theo dạng gạch đầu dòng.",
    priority: "normal",
    tokenBudget: 30_000,
  },
  {
    category: "office",
    label: "Kế hoạch sự kiện / dự án",
    title: "Lập kế hoạch tổ chức sự kiện",
    description:
      "Lập bảng tiến độ chi tiết, phân công đầu việc, checklist chuẩn bị và dự trù ngân sách cho sự kiện/dự án.",
    priority: "normal",
    tokenBudget: 40_000,
  },
  {
    category: "office",
    label: "Đề xuất hợp tác (Manager)",
    title: "Soạn hồ sơ đề xuất hợp tác",
    description:
      "Họp nhóm cùng Manager để soạn bản đề xuất hợp tác chuyên nghiệp gồm mục tiêu, quyền lợi hai bên và kế hoạch triển khai.",
    priority: "important",
    tokenBudget: 60_000,
  },
  // Web & Code
  {
    category: "tech",
    label: "Trang Landing Page HTML",
    title: "Tạo trang Landing Page",
    description: "Tạo một trang web HTML tĩnh hiện đại, responsive, có hiệu ứng mượt mà.",
    priority: "normal",
    tokenBudget: 40_000,
  },
  {
    category: "tech",
    label: "Viết & Kiểm thử Code",
    title: "Xây dựng module tiện ích",
    description:
      "Thiết kế, cài đặt mã nguồn sạch kèm kiểm thử cơ bản và hướng dẫn sử dụng ngắn gọn.",
    priority: "normal",
    tokenBudget: 40_000,
  },
  {
    category: "tech",
    label: "Kiến trúc hệ thống (Manager)",
    title: "Thiết kế kiến trúc & Đánh giá kỹ thuật",
    description:
      "Họp nhóm cùng Manager để phân tích yêu cầu kỹ thuật, đánh giá rủi ro và lập tài liệu kiến trúc chi tiết.",
    priority: "important",
    tokenBudget: 60_000,
  },
];

const MAX_TASK_BUDGET = 2_000_000;

const BUDGET_PRESETS: readonly { label: string; sub: string; value: number }[] = [
  { label: "Gọn nhẹ", sub: "30K", value: 30_000 },
  { label: "Tiêu chuẩn", sub: "80K", value: 80_000 },
  { label: "Chuyên sâu", sub: "200K", value: 200_000 },
  { label: "Dự án lớn", sub: "500K", value: 500_000 },
];

const SEARCH_KEYWORDS_RE =
  /\b(search|research|lookup|find|investigate|compare|trend|trends|news|price|prices)\b|tìm kiếm|tìm hiểu|tra cứu|nghiên cứu|tổng hợp|so sánh|giá vàng|tin tức|mới nhất|xu hướng/i;

const WEB_UI_KEYWORDS_RE =
  /\b(web|website|html|css|landing\s*page|ui|ux|dashboard|frontend|webpage|form|modal)\b|trang web|website|giao diện|landing page/i;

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

const ACCEPTED_UPLOAD_EXT = ".txt,.md,.csv,.json,.html,.htm,.css,.js,.ts,.xml,.yaml,.yml";
const MAX_ATTACHMENT_BYTES = 500_000;

interface AttachedFileDraft {
  name: string;
  content: string;
  sizeBytes: number;
}

function sanitizeAttachmentName(rawName: string): string {
  const base = rawName.split(/[/\\]/).pop() ?? rawName;
  const cleaned = base
    .replace(/[/\\:*?"<>|\0]/g, "-")
    .replace(/\s+/g, "-")
    .trim();
  return cleaned || "tai-lieu.txt";
}

export interface NewTaskDraft {
  title: string;
  description: string;
  priority: "normal" | "important";
  tokenBudget: number;
  targetAgent?: AgentRole | "auto";
}

export interface NewTaskCreatedOptions {
  watchInOffice: boolean;
}

interface NewTaskModalProps {
  open: boolean;
  initialDraft?: NewTaskDraft | null;
  onClose: () => void;
  onCreated?: (options: NewTaskCreatedOptions) => void;
}

export function NewTaskModal({ open, initialDraft, onClose, onCreated }: NewTaskModalProps) {
  const [templateCategory, setTemplateCategory] = useState<TemplateCategory>("business");
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<"normal" | "important">("normal");
  const [targetAgent, setTargetAgent] = useState<AgentRole | "auto">("auto");
  const [tokenBudget, setTokenBudget] = useState(80_000);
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
  const [attachments, setAttachments] = useState<AttachedFileDraft[]>([]);
  const formRef = useRef<HTMLFormElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    if (!initialDraft) {
      setTargetAgent("auto");
      return;
    }
    setSelectedTemplate(null);
    setTitle(initialDraft.title);
    setDescription(initialDraft.description);
    setPriority(initialDraft.priority);
    setTargetAgent(initialDraft.targetAgent ?? "auto");
    setTokenBudget(initialDraft.tokenBudget);
    setAttachments([]);
    setError(null);
  }, [open, initialDraft]);

  const handleSelectAttachments = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError(null);
    const next: AttachedFileDraft[] = [];
    for (const file of Array.from(fileList).slice(0, 5)) {
      if (file.size > MAX_ATTACHMENT_BYTES) {
        setError(`Tệp "${file.name}" vượt quá giới hạn 500 KB.`);
        continue;
      }
      const content = await file.text();
      next.push({
        name: sanitizeAttachmentName(file.name),
        content,
        sizeBytes: file.size,
      });
    }
    if (next.length > 0) {
      setAttachments((prev) => {
        const merged = new Map(prev.map((a) => [a.name, a]));
        for (const item of next) merged.set(item.name, item);
        return Array.from(merged.values()).slice(0, 5);
      });
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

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
      const targetFolder = sanitizeFolderPreview(title) || "tai-lieu-chung";
      const uploadedPaths: string[] = [];

      for (const file of attachments) {
        const destPath = `${targetFolder}/tai-lieu/${file.name}`;
        const upRes = await apiFetch("/workspace/file", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ path: destPath, content: file.content }),
        });
        if (!upRes.ok) {
          const upErr = (await upRes.json().catch(() => null)) as { error?: string } | null;
          throw new Error(upErr?.error ?? `Không thể tải tệp đính kèm "${file.name}"`);
        }
        uploadedPaths.push(destPath);
      }

      const attachmentNote =
        uploadedPaths.length > 0
          ? `\n\nTài liệu đính kèm cần đọc và tham khảo:\n${uploadedPaths.map((p) => `- ${p}`).join("\n")}`
          : "";
      const finalDescription = `${description.trim()}${attachmentNote}`.trim().slice(0, 2000);

      const response = await apiFetch("/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: finalDescription,
          priority,
          tokenBudget,
          ...(targetAgent !== "auto" ? { targetAgent } : {}),
        }),
      });
      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        throw new Error(body.error ?? "Không thể tạo tác vụ");
      }
      setTitle("");
      setDescription("");
      setTargetAgent("auto");
      setAttachments([]);
      setSelectedTemplate(null);
      onCreated?.({ watchInOffice });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đã xảy ra lỗi");
    } finally {
      setSubmitting(false);
    }
  }, [
    title,
    description,
    attachments,
    priority,
    targetAgent,
    tokenBudget,
    submitting,
    watchInOffice,
    onCreated,
    onClose,
  ]);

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
    if (targetAgent !== "auto") {
      const direct = AGENT_PROFILES.find((a) => a.role === targetAgent);
      return direct ? [direct] : [];
    }
    const needResearch = SEARCH_KEYWORDS_RE.test(`${title} ${description}`);
    const needTester = WEB_UI_KEYWORDS_RE.test(`${title} ${description}`);
    const ids: string[] = [];
    if (priority === "important") ids.push("director");
    ids.push("planner");
    if (needResearch) ids.push("research");
    ids.push("coder", "reviewer");
    if (needTester) ids.push("tester");
    return ids
      .map((id) => AGENT_PROFILES.find((a) => a.id === id))
      .filter((a): a is NonNullable<typeof a> => Boolean(a));
  }, [title, description, priority, targetAgent]);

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

        {/* Multi-industry Quick Templates */}
        <div className="mb-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 text-[11px] font-medium text-slate-400">
              <Sparkles className="h-3 w-3 text-[#4C8DF6]" aria-hidden="true" />
              <span>Mẫu giao việc theo lĩnh vực:</span>
            </div>
            <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#0F141B] p-0.5">
              {TEMPLATE_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setTemplateCategory(cat.id);
                  }}
                  className={`rounded-md px-2 py-0.5 text-[10px] font-semibold transition ${
                    templateCategory === cat.id
                      ? "bg-[#4C8DF6] text-slate-950"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {TASK_TEMPLATES.filter((t) => t.category === templateCategory).map((tpl) => {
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

            {/* Reference file attachments */}
            <div className="mt-2">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept={ACCEPTED_UPLOAD_EXT}
                onChange={(e) => {
                  void handleSelectAttachments(e.target.files);
                }}
                className="hidden"
                aria-label="Chọn tệp đính kèm tham khảo"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    fileInputRef.current?.click();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0F141B] px-2.5 py-1 text-[11px] font-medium text-slate-300 transition hover:border-[#4C8DF6] hover:text-white"
                >
                  <Paperclip className="h-3 w-3 text-[#4C8DF6]" aria-hidden="true" />
                  <span>Đính kèm tài liệu (.txt, .csv, .md, .html...)</span>
                </button>
                {attachments.length > 0 && (
                  <span className="text-[10px] text-slate-500">
                    Lưu vào {folderPreview || "tai-lieu-chung"}/tai-lieu/
                  </span>
                )}
              </div>
              {attachments.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {attachments.map((att) => (
                    <span
                      key={att.name}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#4C8DF6]/40 bg-[#4C8DF6]/10 px-2 py-0.5 text-[11px] text-slate-200"
                    >
                      <span className="max-w-[160px] truncate font-mono">{att.name}</span>
                      <span className="text-[10px] text-slate-400">
                        ({(att.sizeBytes / 1024).toFixed(1)} KB)
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setAttachments((prev) => prev.filter((item) => item.name !== att.name));
                        }}
                        aria-label={`Gỡ tệp ${att.name}`}
                        className="text-slate-400 hover:text-rose-300"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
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

          {/* Direct Agent / Auto Team selector */}
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="font-medium text-slate-300">Người thực hiện</span>
              <span className="text-[11px] text-slate-500">
                {targetAgent === "auto"
                  ? "Cả đội tự phối hợp"
                  : "Giao riêng 1 người · Tiết kiệm token"}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setTargetAgent("auto");
                }}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                  targetAgent === "auto"
                    ? "border-[#4C8DF6] bg-[#4C8DF6]/15 text-[#4C8DF6]"
                    : "border-slate-700 bg-[#0F141B] text-slate-300 hover:border-slate-500"
                }`}
              >
                Cả đội tự phối hợp
              </button>
              {AGENT_PROFILES.map((agent) => {
                const selected = targetAgent === agent.role;
                return (
                  <button
                    key={agent.id}
                    type="button"
                    onClick={() => {
                      setTargetAgent(agent.role);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                      selected
                        ? "border-[#4C8DF6] bg-[#4C8DF6]/15 text-white"
                        : "border-slate-700 bg-[#0F141B] text-slate-300 hover:border-slate-500"
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: agent.color }}
                      aria-hidden="true"
                    />
                    <span>{agent.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Expected agent pipeline preview */}
          <div className="rounded-xl border border-slate-800 bg-[#0F141B]/70 px-3 py-2">
            <div className="mb-1.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              <span>
                {targetAgent === "auto"
                  ? "Đội ngũ dự kiến tham gia"
                  : "Nhân sự xử lý trực tiếp"}
              </span>
              {targetAgent !== "auto" && (
                <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-sans text-[10px] font-medium normal-case text-emerald-300">
                  Chạy 1 lượt · Tiết kiệm token
                </span>
              )}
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
            <div className="grid grid-cols-4 gap-1.5">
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
                    <div className="font-mono text-[10px] opacity-75">{preset.sub}</div>
                  </button>
                );
              })}
            </div>
            {showAdvancedBudget && (
              <div className="mt-2.5 rounded-xl border border-slate-800 bg-[#0F141B] p-2.5">
                <div className="mb-1.5 flex items-center justify-between text-[11px] text-slate-400">
                  <span>Giới hạn Token tối đa (tối đa 2M)</span>
                  <span className="font-mono text-[#4C8DF6]">
                    {tokenBudget.toLocaleString("en-US")} (~${estimatedMaxUsd.toFixed(3)})
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    id="task-budget"
                    type="range"
                    min={10_000}
                    max={500_000}
                    step={10_000}
                    value={Math.min(500_000, tokenBudget)}
                    onChange={(e) => {
                      setTokenBudget(Number(e.target.value));
                    }}
                    aria-label="Ngân sách Token tối đa"
                    className="flex-1 accent-[#4C8DF6]"
                  />
                  <input
                    type="number"
                    min={5_000}
                    max={MAX_TASK_BUDGET}
                    step={10_000}
                    value={tokenBudget}
                    onChange={(e) => {
                      const n = Number(e.target.value);
                      if (Number.isFinite(n)) {
                        setTokenBudget(Math.max(5_000, Math.min(MAX_TASK_BUDGET, n)));
                      }
                    }}
                    aria-label="Nhập số token tối đa"
                    className="w-24 rounded-lg border border-slate-700 bg-[#1A212C] px-2 py-1 text-right font-mono text-[11px] text-slate-100 outline-none focus:border-[#4C8DF6]"
                  />
                </div>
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
