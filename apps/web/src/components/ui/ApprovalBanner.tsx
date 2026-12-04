import { Check, ShieldAlert, X } from "lucide-react";
import { useState } from "react";
import { AGENT_PROFILES } from "../../scene/agents/agentStore";
import { useEventStore } from "../../stores/eventStore";

export function ApprovalBanner() {
  const pendingApprovals = useEventStore((s) => s.pendingApprovals);
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  if (pendingApprovals.length === 0) return null;

  const current = pendingApprovals[0];
  if (!current) return null;

  const agentName = AGENT_PROFILES.find((a) => a.id === current.agentId)?.name ?? current.agentId;

  const handleRespond = async (approved: boolean) => {
    setSubmittingId(current.approvalId);
    try {
      await fetch(`/approvals/${current.approvalId}/respond`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approved }),
      });
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <div
      role="alertdialog"
      aria-label="Yêu cầu phê duyệt thao tác"
      className="fixed right-4 top-4 z-30 w-80 rounded-2xl border border-amber-500/50 bg-[#1A212C]/95 p-4 text-slate-100 shadow-2xl backdrop-blur"
    >
      <div className="mb-2 flex items-center gap-2 text-amber-400">
        <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="text-xs font-bold uppercase tracking-wider">
          Cần phê duyệt ({pendingApprovals.length})
        </span>
      </div>
      <p className="text-xs text-slate-300">
        <span className="font-semibold text-white">{agentName}</span> muốn thực thi công cụ{" "}
        <span className="font-mono text-amber-300">{current.tool}</span>:
      </p>
      <div className="mt-2 rounded-lg border border-slate-700 bg-[#0F141B] px-2.5 py-2 font-mono text-[11px] text-slate-200">
        {current.summary}
      </div>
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
          <span>Từ chối</span>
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
          <span>Phê duyệt</span>
        </button>
      </div>
    </div>
  );
}
