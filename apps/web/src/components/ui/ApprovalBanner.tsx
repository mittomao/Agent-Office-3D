import { Check, Clock, Coins, ShieldAlert, X } from "lucide-react";
import { useEffect, useState } from "react";
import { apiFetch } from "../../lib/api";
import { AGENT_PROFILES } from "../../scene/agents/agentStore";
import { useEventStore } from "../../stores/eventStore";

const MAX_EXTRA_TOKENS = 2_000_000;
const QUICK_TOKEN_AMOUNTS = [50_000, 100_000, 200_000] as const;

export function ApprovalBanner() {
  const pendingApprovals = useEventStore((s) => s.pendingApprovals);
  const dismissApproval = useEventStore((s) => s.dismissApproval);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [extraTokens, setExtraTokens] = useState<number>(50_000);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [waitedSeconds, setWaitedSeconds] = useState(0);

  const current = pendingApprovals[0] ?? null;
  const currentId = current?.approvalId ?? null;

  useEffect(() => {
    if (!currentId) {
      setWaitedSeconds(0);
      return;
    }
    setWaitedSeconds(0);
    const timer = window.setInterval(() => {
      setWaitedSeconds((s) => s + 1);
    }, 1000);
    return () => {
      window.clearInterval(timer);
    };
  }, [currentId]);

  if (!current) return null;

  const isTokenBudget = current.tool === "token_budget";
  const agentName = AGENT_PROFILES.find((a) => a.id === current.agentId)?.name ?? current.agentId;
  const estimatedUsd = (extraTokens / 1_000_000) * 0.3;

  const handleRespond = async (approved: boolean) => {
    setSubmittingId(current.approvalId);
    setErrorMsg(null);
    try {
      const res = await apiFetch(`/approvals/${current.approvalId}/respond`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          approved,
          ...(isTokenBudget && approved ? { extraTokens } : {}),
        }),
      });
      if (!res.ok) {
        if (res.status === 404) {
          dismissApproval(current.approvalId);
          return;
        }
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        setErrorMsg(data?.error ?? `Lỗi phản hồi (${String(res.status)})`);
      }
    } catch {
      setErrorMsg("Không thể kết nối tới server.");
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <div
      role="alertdialog"
      aria-label={isTokenBudget ? "Xác nhận cấp thêm token" : "Yêu cầu phê duyệt thao tác"}
      className="animate-slide-in-right fixed right-4 top-4 z-50 w-80 rounded-2xl border border-amber-500/60 bg-[#1A212C]/95 p-4 text-slate-100 shadow-2xl shadow-amber-950/30 backdrop-blur"
    >
      <div className="mb-2 flex items-center justify-between gap-2 text-amber-400">
        <div className="flex items-center gap-2">
          {isTokenBudget ? (
            <Coins className="h-4 w-4 shrink-0 animate-pulse" aria-hidden="true" />
          ) : (
            <ShieldAlert className="h-4 w-4 shrink-0 animate-pulse" aria-hidden="true" />
          )}
          <span className="text-xs font-bold uppercase tracking-wider">
            {isTokenBudget
              ? `Vượt hạn mức Token (${String(pendingApprovals.length)})`
              : `Cần phê duyệt (${String(pendingApprovals.length)})`}
          </span>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] text-amber-300">
          <Clock className="h-2.5 w-2.5" aria-hidden="true" />
          {waitedSeconds}s
        </span>
      </div>

      <p className="text-xs text-slate-300">
        <span className="font-semibold text-white">{agentName}</span>{" "}
        {isTokenBudget
          ? "đang tạm dừng vì sắp vượt mức xử lý đã chọn."
          : current.tool === "write_file"
            ? "muốn cập nhật nội dung một tệp đã có:"
            : current.tool === "run_command"
              ? "muốn chạy một lệnh kiểm tra trong Workspace:"
              : "cần bạn xác nhận thao tác sau:"}
      </p>

      <div className="mt-2 rounded-lg border border-slate-700 bg-[#0F141B] px-2.5 py-2 font-mono text-[11px] text-slate-200">
        {current.summary}
      </div>

      {isTokenBudget && (
        <div className="mt-3 rounded-xl border border-slate-800 bg-[#0F141B] p-2.5">
          <div className="mb-1.5 flex items-center justify-between text-[11px]">
            <span className="text-slate-400">Cấp thêm token:</span>
            <span className="font-mono font-bold text-[#4C8DF6]">
              +{extraTokens.toLocaleString("en-US")}{" "}
              <span className="font-normal text-slate-400">(~${estimatedUsd.toFixed(3)})</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="range"
              min={10_000}
              max={500_000}
              step={10_000}
              value={Math.min(500_000, extraTokens)}
              onChange={(e) => {
                setExtraTokens(Number(e.target.value));
              }}
              aria-label="Chọn số token cấp thêm"
              className="flex-1 accent-[#4C8DF6]"
            />
            <input
              type="number"
              min={5_000}
              max={MAX_EXTRA_TOKENS}
              step={10_000}
              value={extraTokens}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (Number.isFinite(n)) {
                  setExtraTokens(Math.max(5_000, Math.min(MAX_EXTRA_TOKENS, n)));
                }
              }}
              aria-label="Nhập số token cấp thêm"
              className="w-20 rounded-lg border border-slate-700 bg-[#1A212C] px-2 py-1 text-right font-mono text-[11px] text-slate-100 outline-none focus:border-[#4C8DF6]"
            />
          </div>
          <div className="mt-2 flex gap-1.5">
            {QUICK_TOKEN_AMOUNTS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => {
                  setExtraTokens(amt);
                }}
                className={`flex-1 rounded-lg border py-1 font-mono text-[11px] font-semibold transition ${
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
      )}

      {errorMsg && (
        <p className="mt-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-300">
          {errorMsg}
        </p>
      )}

      <div className="mt-3 flex items-center justify-end gap-2">
        <button
          type="button"
          disabled={submittingId === current.approvalId}
          onClick={() => {
            void handleRespond(false);
          }}
          className="flex items-center gap-1 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/25 disabled:opacity-50"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isTokenBudget ? "Dừng việc" : "Từ chối"}</span>
        </button>
        <button
          type="button"
          disabled={submittingId === current.approvalId}
          onClick={() => {
            void handleRespond(true);
          }}
          className="flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
        >
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isTokenBudget ? "Cấp thêm & Tiếp tục" : "Phê duyệt"}</span>
        </button>
      </div>
    </div>
  );
}
