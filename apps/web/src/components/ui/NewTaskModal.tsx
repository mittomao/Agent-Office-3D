import { Send, Sparkles, X } from "lucide-react";
import { useEffect, useState } from "react";
import { apiFetch } from "../../lib/api";

interface TaskTemplate {
  label: string;
  title: string;
  description: string;
  priority: "normal" | "important";
  tokenBudget: number;
}

const TASK_TEMPLATES: readonly TaskTemplate[] = [
  {
    label: "Trang Web / UI tĩnh",
    title: "Tạo trang Landing Page",
    description:
      "Tạo 1 trang HTML tĩnh hiện đại, responsive, dùng CSS gọn nhẹ và lưu vào web/index.html.",
    priority: "normal",
    tokenBudget: 40_000,
  },
  {
    label: "Tra cứu & Báo cáo (.md)",
    title: "Tra cứu & Tổng hợp thông tin",
    description:
      "Tìm kiếm thông tin mới nhất về chủ đề yêu cầu, trích dẫn nguồn rõ ràng và lưu báo cáo ra tệp markdown (.md).",
    priority: "normal",
    tokenBudget: 30_000,
  },
  {
    label: "Viết & Kiểm thử Code",
    title: "Viết module tiện ích",
    description: "Thiết kế, cài đặt mã nguồn sạch kèm kiểm thử cơ bản trong workspace.",
    priority: "normal",
    tokenBudget: 40_000,
  },
  {
    label: "Chiến lược (Quan trọng)",
    title: "Đánh giá & Lập kế hoạch tổng thể",
    description:
      "Họp nhóm cùng Giám đốc để phân tích yêu cầu, đánh giá rủi ro và lập tài liệu triển khai chi tiết.",
    priority: "important",
    tokenBudget: 60_000,
  },
];

interface NewTaskModalProps {
  open: boolean;
  onClose: () => void;
  onCreated?: () => void;
}

export function NewTaskModal({ open, onClose, onCreated }: NewTaskModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<"normal" | "important">("normal");
  const [tokenBudget, setTokenBudget] = useState(40000);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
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
      onCreated?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đã xảy ra lỗi");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-task-modal-title"
      className="animate-fade-in fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
    >
      <div className="animate-scale-in w-full max-w-lg rounded-2xl border border-slate-800 bg-[#1A212C] p-5 text-slate-100 shadow-2xl">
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

        <div className="mb-3">
          <div className="mb-1.5 flex items-center gap-1 text-[11px] font-medium text-slate-400">
            <Sparkles className="h-3 w-3 text-[#4C8DF6]" aria-hidden="true" />
            <span>Mẫu giao việc nhanh:</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {TASK_TEMPLATES.map((tpl) => (
              <button
                key={tpl.label}
                type="button"
                onClick={() => {
                  setTitle(tpl.title);
                  setDescription(tpl.description);
                  setPriority(tpl.priority);
                  setTokenBudget(tpl.tokenBudget);
                }}
                className="rounded-lg border border-slate-700 bg-[#0F141B] px-2.5 py-1 text-[11px] font-medium text-slate-300 transition hover:border-[#4C8DF6] hover:text-white"
              >
                {tpl.label}
              </button>
            ))}
          </div>
        </div>

        <form
          onSubmit={(e) => {
            void handleSubmit(e);
          }}
          className="space-y-4"
        >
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
              placeholder="Ví dụ: Viết unit test cho module giỏ hàng"
              className="w-full rounded-lg border border-slate-700 bg-[#0F141B] px-3 py-2 text-sm text-slate-100 outline-none focus:border-[#4C8DF6] focus:ring-1 focus:ring-[#4C8DF6]"
            />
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
              placeholder="Yêu cầu cụ thể hoặc phạm vi thư mục..."
              className="w-full rounded-lg border border-slate-700 bg-[#0F141B] px-3 py-2 text-sm text-slate-100 outline-none focus:border-[#4C8DF6] focus:ring-1 focus:ring-[#4C8DF6]"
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
                className={`rounded-lg border px-3 py-2 text-xs font-medium transition ${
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
                className={`rounded-lg border px-3 py-2 text-xs font-medium transition ${
                  priority === "important"
                    ? "border-[#F59E0B] bg-[#F59E0B]/15 text-[#F59E0B]"
                    : "border-slate-700 bg-[#0F141B] text-slate-300 hover:border-slate-600"
                }`}
              >
                Quan trọng (Giám đốc)
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="task-budget" className="mb-1.5 flex justify-between text-xs text-slate-300">
              <span>Ngân sách Token tối đa</span>
              <span className="font-mono text-[#4C8DF6]">{tokenBudget.toLocaleString("en-US")}</span>
            </label>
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
              className="w-full accent-[#4C8DF6]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700 bg-[#0F141B] px-4 py-2 text-xs font-medium text-slate-300 hover:text-white focus:outline-none focus:ring-2 focus:ring-slate-500"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting || title.trim().length === 0}
              className="flex items-center gap-1.5 rounded-lg bg-[#4C8DF6] px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-[#6aa1fa] focus:outline-none focus:ring-2 focus:ring-[#4C8DF6] disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{submitting ? "Đang gửi..." : "Giao việc"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
