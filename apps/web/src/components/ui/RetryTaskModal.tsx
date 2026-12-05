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

const QUICK_TOKEN_AMOUNTS = [10_000, 20_000, 50_000] as const;

export function RetryTaskModal({ task, onClose, onConfirm }: RetryTaskModalProps) {
  const [extraTokens, setExtraTokens] = useState<number>(20_000);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const confirmRetry = useCallback(async () => {
    if (!task || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await onConfirm(task.id, extraTokens);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Không thể thử lại tác vụ");
    } finally {
      setSubmitting(false);
    }
  }, [task, submitting, onConfirm, extraTokens, onClose]);

  useEffect(() => {
    if (!task) return;
    setExtraTokens(20_000);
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
            <Coins className="h-4 w-4 shrink-0" aria-hidden="true" />
            <h2 id="retry-task-title" className="text-sm font-bold uppercase tracking-wider">
              Cấp thêm Token &amp; Thử lại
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

        <div className="mt-2.5 rounded-lg border border-slate-700 bg-[#0F141B] px-3 py-2 font-mono text-[11px] text-slate-300">
          Đã dùng: {task.tokensUsed.toLocaleString("en-US")} /{" "}
          {task.tokenBudget.toLocaleString("en-US")} tokens
        </div>

        <div className="mt-3 rounded-xl border border-slate-800 bg-[#0F141B] p-3">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="text-slate-400">Cấp thêm token:</span>
            <span className="font-mono font-bold text-[#4C8DF6]">
              +{extraTokens.toLocaleString("en-US")}{" "}
              <span className="font-normal text-slate-400">(~${estimatedUsd.toFixed(3)})</span>
            </span>
          </div>
          <input
            type="range"
            min={10_000}
            max={100_000}
            step={5_000}
            value={extraTokens}
            onChange={(e) => {
              setExtraTokens(Number(e.target.value));
            }}
            aria-label="Chọn số token cấp thêm khi thử lại"
            className="w-full accent-[#4C8DF6]"
          />
          <div className="mt-2 flex gap-2">
            {QUICK_TOKEN_AMOUNTS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => {
                  setExtraTokens(amt);
                }}
                className={`flex-1 rounded-lg border py-1.5 font-mono text-xs font-semibold transition ${
                  extraTokens === amt
                    ? "border-[#4C8DF6] bg-[#4C8DF6]/20 text-[#4C8DF6]"
                    : "border-slate-700 bg-[#1A212C] text-slate-300 hover:border-slate-500"
                }`}
              >
                +{(amt / 1000).toFixed(0)}K
              </button>
            ))}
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
            <span>{submitting ? "Đang gửi..." : "Cấp thêm & Tiếp tục"}</span>
            <kbd className="rounded bg-slate-950/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-950/80">
              ⌘↵
            </kbd>
          </button>
        </div>
      </form>
    </div>
  );
}
