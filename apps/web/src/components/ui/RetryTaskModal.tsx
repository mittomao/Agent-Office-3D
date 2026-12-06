import { Coins, RotateCcw, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { AGENT_PROFILES } from "../../scene/agents/agentStore";

export interface RetryableTask {
  id: string;
  title: string;
  assigneeId: string | null;
  tokensUsed: number;
  tokenBudget: number;
}

interface RetryTaskModalProps {
  task: RetryableTask | null;
  onClose: () => void;
  onConfirm: (taskId: string, extraTokens: number) => Promise<void>;
}

const MAX_EXTRA_TOKENS = 2_000_000;
const QUICK_TOKEN_AMOUNTS = [50_000, 100_000, 200_000] as const;

export function RetryTaskModal({ task, onClose, onConfirm }: RetryTaskModalProps) {
  const [extraTokens, setExtraTokens] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isLowOrOutOfBudget = task ? task.tokensUsed >= task.tokenBudget * 0.85 : false;
  const remainingTokens = task ? Math.max(0, task.tokenBudget - task.tokensUsed) : 0;

  const confirmRetry = useCallback(async () => {
    if (!task || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const safeExtra = Math.max(0, Math.min(MAX_EXTRA_TOKENS, Math.round(extraTokens)));
      await onConfirm(task.id, safeExtra);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Không thể thử lại tác vụ");
    } finally {
      setSubmitting(false);
    }
  }, [task, submitting, onConfirm, extraTokens, onClose]);

  useEffect(() => {
    if (!task) return;
    const needsMoreBudget = task.tokensUsed >= task.tokenBudget * 0.85;
    setExtraTokens(needsMoreBudget ? 50_000 : 0);
    setErrorMsg(null);
  }, [task]);

  useEffect(() => {
    if (!task) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !submitting) {
        onClose();
        return;
      }
      if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
        event.preventDefault();
        void confirmRetry();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [task, submitting, onClose, confirmRetry]);

  if (!task) return null;

  const resumeAgentName =
    AGENT_PROFILES.find((a) => a.id === task.assigneeId)?.name ??
    task.assigneeId ??
    "Bước bị gián đoạn";
  const estimatedUsd = (extraTokens / 1_000_000) * 0.3;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void confirmRetry();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="retry-task-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
      className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
    >
      <form
        onSubmit={handleSubmit}
        className="animate-scale-in w-full max-w-md rounded-2xl border border-amber-500/40 bg-[#1A212C] p-5 text-slate-100 shadow-2xl"
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="flex items-center gap-2 text-amber-400">
            {isLowOrOutOfBudget ? (
              <Coins className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <h2 id="retry-task-title" className="text-sm font-bold uppercase tracking-wider">
              {isLowOrOutOfBudget ? "Cấp thêm Token & Thử lại" : "Thử lại tác vụ"}
            </h2>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Đóng hộp thoại thử lại"
            className="rounded-lg border border-slate-700 bg-[#0F141B] p-1 text-slate-400 hover:text-slate-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p className="text-xs text-slate-300">
          Tác vụ <span className="font-semibold text-white">{task.title}</span> sẽ tiếp tục từ bước{" "}
          <span className="font-semibold text-amber-300">{resumeAgentName}</span> (giữ nguyên kết
          quả các bước trước đó).
        </p>

        <div className="mt-2.5 flex items-center justify-between rounded-lg border border-slate-700 bg-[#0F141B] px-3 py-2 font-mono text-[11px] text-slate-300">
          <span>
            Đã dùng: {task.tokensUsed.toLocaleString("en-US")} /{" "}
            {task.tokenBudget.toLocaleString("en-US")}
          </span>
          {!isLowOrOutOfBudget && (
            <span className="text-[#5BD68A]">
              Còn dư {remainingTokens.toLocaleString("en-US")}
            </span>
          )}
        </div>

        {!isLowOrOutOfBudget && (
          <p className="mt-2 text-[11px] text-slate-400">
            Tác vụ gặp lỗi không phải do thiếu token (ví dụ: quá thời gian chờ, lỗi mạng hoặc quá
            tải API). Bạn có thể thử lại ngay mà không cần cấp thêm token.
          </p>
        )}

        <div className="mt-3 rounded-xl border border-slate-800 bg-[#0F141B] p-3">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="text-slate-400">
              {isLowOrOutOfBudget ? "Cấp thêm token:" : "Cấp thêm token (tuỳ chọn):"}
            </span>
            <span className="font-mono font-bold text-[#4C8DF6]">
              +{extraTokens.toLocaleString("en-US")}{" "}
              {extraTokens > 0 && (
                <span className="font-normal text-slate-400">(~${estimatedUsd.toFixed(3)})</span>
              )}
            </span>
          </div>

          <div className="mb-2 flex flex-wrap gap-1.5">
            {!isLowOrOutOfBudget && (
              <button
                type="button"
                onClick={() => {
                  setExtraTokens(0);
                }}
                className={`flex-1 rounded-lg border py-1.5 font-mono text-[11px] font-semibold transition ${
                  extraTokens === 0
                    ? "border-[#5BD68A] bg-[#5BD68A]/20 text-[#5BD68A]"
                    : "border-slate-700 bg-[#1A212C] text-slate-300 hover:border-slate-500"
                }`}
              >
                Giữ nguyên (+0)
              </button>
            )}
            {QUICK_TOKEN_AMOUNTS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => {
                  setExtraTokens(amt);
                }}
                className={`flex-1 rounded-lg border py-1.5 font-mono text-[11px] font-semibold transition ${
                  extraTokens === amt
                    ? "border-[#4C8DF6] bg-[#4C8DF6]/20 text-[#4C8DF6]"
                    : "border-slate-700 bg-[#1A212C] text-slate-300 hover:border-slate-500"
                }`}
              >
                +{(amt / 1000).toFixed(0)}K
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <input
              type="range"
              min={0}
              max={500_000}
              step={10_000}
              value={Math.min(500_000, extraTokens)}
              onChange={(e) => {
                setExtraTokens(Number(e.target.value));
              }}
              aria-label="Chọn số token cấp thêm khi thử lại"
              className="flex-1 accent-[#4C8DF6]"
            />
            <input
              type="number"
              min={0}
              max={MAX_EXTRA_TOKENS}
              step={5_000}
              value={extraTokens}
              onChange={(e) => {
                const n = Number(e.target.value);
                setExtraTokens(Number.isFinite(n) ? Math.max(0, Math.min(MAX_EXTRA_TOKENS, n)) : 0);
              }}
              aria-label="Nhập số token cấp thêm"
              className="w-24 rounded-lg border border-slate-700 bg-[#1A212C] px-2 py-1 text-right font-mono text-[11px] text-slate-100 outline-none focus:border-[#4C8DF6]"
            />
          </div>
        </div>

        {errorMsg && (
          <p className="mt-3 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            {errorMsg}
          </p>
        )}

        <div className="mt-4 flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-xl border border-slate-700 bg-[#0F141B] px-3.5 py-2 text-xs font-medium text-slate-300 hover:text-white disabled:opacity-50"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {submitting
                ? "Đang gửi..."
                : extraTokens > 0
                  ? "Cấp thêm & Tiếp tục"
                  : "Thử lại ngay"}
            </span>
            <kbd className="rounded bg-slate-950/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-950/80">
              ⌘↵
            </kbd>
          </button>
        </div>
      </form>
    </div>
  );
}
