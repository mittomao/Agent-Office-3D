import { Coins, Cpu, RefreshCw, TrendingUp } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch } from "../../lib/api";
import { AGENT_PROFILES } from "../../scene/agents/agentStore";
import { useEventStore } from "../../stores/eventStore";

interface CostTaskItem {
  id: string;
  title: string;
  status: "todo" | "running" | "done" | "failed";
  assigneeId: string | null;
  tokenBudget: number;
  tokensUsed: number;
  costUsd?: number;
}

export function CostDashboard() {
  const [tasks, setTasks] = useState<CostTaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const liveTasks = useEventStore((s) => s.tasks);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch("/tasks");
      if (!res.ok) return;
      const data = (await res.json()) as { tasks?: CostTaskItem[] };
      if (Array.isArray(data.tasks)) {
        setTasks(data.tasks);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const initialLoadRef = useRef(true);

  useEffect(() => {
    if (initialLoadRef.current) {
      initialLoadRef.current = false;
      void loadTasks();
      return;
    }
    const timer = setTimeout(() => {
      void loadTasks();
    }, 300);
    return () => {
      clearTimeout(timer);
    };
  }, [loadTasks, liveTasks]);

  const totalTokens = tasks.reduce((sum, t) => sum + t.tokensUsed, 0);
  const totalBudget = tasks.reduce((sum, t) => sum + t.tokenBudget, 0);
  const totalCostUsd = tasks.reduce(
    (sum, t) => sum + (t.costUsd ?? (t.tokensUsed / 1_000_000) * 0.6),
    0,
  );
  const budgetPct = totalBudget > 0 ? Math.min(100, (totalTokens / totalBudget) * 100) : 0;

  return (
    <section className="flex h-full flex-col overflow-y-auto bg-[#0F141B] p-6 text-slate-100">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Bảng thống kê chi phí & Token</h2>
          <p className="text-xs text-slate-400">
            Theo dõi mức tiêu thụ token và chi phí ước tính theo từng tác vụ AI Agent.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            void loadTasks();
          }}
          className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#1A212C] px-3 py-2 text-xs font-medium text-slate-200 hover:border-[#4C8DF6]"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Làm mới</span>
        </button>
      </div>

      {/* Summary cards */}
      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-800 bg-[#1A212C] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Tổng Token tiêu thụ</span>
            <Cpu className="h-4 w-4 text-[#4C8DF6]" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-white">
            {totalTokens.toLocaleString("en-US")}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            Ngân sách cấp: {totalBudget.toLocaleString("en-US")} tokens
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#1A212C] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Chi phí ước tính (USD)</span>
            <Coins className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-[#F59E0B]">
            ${totalCostUsd.toFixed(4)}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            Tính trên {tasks.length} tác vụ đã ghi nhận
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#1A212C] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Tỷ lệ sử dụng ngân sách</span>
            <TrendingUp className="h-4 w-4 text-[#5BD68A]" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-[#5BD68A]">
            {budgetPct.toFixed(1)}%
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#0F141B]">
            <div
              className="h-full rounded-full bg-[#5BD68A] transition-all"
              style={{ width: `${budgetPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Per-task breakdown */}
      <div className="rounded-2xl border border-slate-800 bg-[#1A212C] p-4">
        <h3 className="mb-3 text-sm font-bold">Chi tiết theo tác vụ</h3>
        {loading ? (
          <div className="py-8 text-center text-xs text-slate-400">Đang tải dữ liệu...</div>
        ) : tasks.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            Chưa có tác vụ nào được ghi nhận.
          </div>
        ) : (
          <div className="space-y-2.5">
            {tasks.map((task) => {
              const pct = task.tokenBudget > 0 ? Math.min(100, (task.tokensUsed / task.tokenBudget) * 100) : 0;
              const agentName =
                AGENT_PROFILES.find((a) => a.id === task.assigneeId)?.name ??
                task.assigneeId ??
                "Chưa giao";
              const cost = task.costUsd ?? (task.tokensUsed / 1_000_000) * 0.6;

              return (
                <div
                  key={task.id}
                  className="rounded-xl border border-slate-800 bg-[#0F141B] p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-100">{task.title}</span>
                    <div className="flex items-center gap-3 font-mono text-[11px]">
                      <span className="text-slate-400">{agentName}</span>
                      <span className="text-[#4C8DF6]">
                        {task.tokensUsed.toLocaleString("en-US")}/{task.tokenBudget.toLocaleString("en-US")}
                      </span>
                      <span className="text-[#F59E0B]">${cost.toFixed(4)}</span>
                    </div>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-[#4C8DF6]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
