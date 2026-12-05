import type { OfficeEvent } from "@agent-office/protocol";
import { Pause, Play, RotateCcw, Square } from "lucide-react";
import { useEffect } from "react";
import { AGENT_PROFILES } from "../../scene/agents/agentStore";
import { mapEventToAgentActions } from "../../scene/agents/eventMapper";
import { useReplayStore, type ReplaySpeed } from "../../stores/replayStore";

const SPEEDS: readonly ReplaySpeed[] = [1, 2, 4];

function describeReplayEvent(event: OfficeEvent | undefined): string {
  if (!event) return "Đã hoàn tất phát lại";
  const agentName = (id: string) => AGENT_PROFILES.find((a) => a.id === id)?.name ?? id;
  switch (event.type) {
    case "agent.state":
      return `${agentName(event.agentId)} → ${event.state}`;
    case "agent.moveTo":
      return `${agentName(event.agentId)} di chuyển tới ${typeof event.target === "string" ? event.target : "vị trí mới"}`;
    case "agent.say":
      return `${agentName(event.agentId)}: "${event.text.slice(0, 72)}${event.text.length > 72 ? "…" : ""}"`;
    case "tool.call":
      return `${agentName(event.agentId)} · ${event.summary ?? event.tool}`;
    case "task.update":
      return `Tác vụ → ${event.status}`;
    case "approval.request":
      return `${agentName(event.agentId)} xin duyệt ${event.tool}`;
  }
}

export function ReplayControls() {
  const isReplaying = useReplayStore((s) => s.isReplaying);
  const isPaused = useReplayStore((s) => s.isPaused);
  const speed = useReplayStore((s) => s.speed);
  const taskTitle = useReplayStore((s) => s.taskTitle);
  const events = useReplayStore((s) => s.events);
  const currentIndex = useReplayStore((s) => s.currentIndex);
  const togglePause = useReplayStore((s) => s.togglePause);
  const setSpeed = useReplayStore((s) => s.setSpeed);
  const advanceIndex = useReplayStore((s) => s.advanceIndex);
  const restartReplay = useReplayStore((s) => s.restartReplay);
  const stopReplay = useReplayStore((s) => s.stopReplay);

  const isFinished = events.length > 0 && currentIndex >= events.length;

  useEffect(() => {
    if (!isReplaying || isPaused) return;
    if (currentIndex >= events.length) return;

    const timer = setTimeout(() => {
      const env = events[currentIndex];
      if (env) {
        mapEventToAgentActions(env.event);
      }
      advanceIndex();
    }, Math.round(900 / speed));

    return () => {
      clearTimeout(timer);
    };
  }, [advanceIndex, currentIndex, events, isPaused, isReplaying, speed]);

  useEffect(() => {
    if (!isReplaying) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (event.code === "Space") {
        event.preventDefault();
        if (isFinished) {
          restartReplay();
        } else {
          togglePause();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isReplaying, isFinished, restartReplay, togglePause]);

  if (!isReplaying) return null;

  const progressPct =
    events.length > 0 ? Math.min(100, Math.round((currentIndex / events.length) * 100)) : 0;
  const activeEvent =
    currentIndex > 0 ? events[Math.min(currentIndex - 1, events.length - 1)]?.event : events[0]?.event;
  const caption = isFinished ? "Đã phát lại toàn bộ sự kiện" : describeReplayEvent(activeEvent);

  return (
    <div
      role="region"
      aria-label="Điều khiển phát lại sự kiện"
      className="animate-scale-in fixed left-1/2 top-4 z-30 flex w-[min(92vw,540px)] -translate-x-1/2 flex-col gap-2 rounded-2xl border border-[#4C8DF6]/50 bg-[#1A212C]/95 px-4 py-2.5 text-xs text-slate-100 shadow-2xl backdrop-blur"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold text-[#4C8DF6]">Phát lại: {taskTitle}</div>
          <div className="truncate text-[11px] text-slate-300">{caption}</div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <span className="font-mono text-[11px] text-slate-400">
            {Math.min(currentIndex, events.length)}/{events.length}
          </span>

          {isFinished ? (
            <button
              type="button"
              onClick={restartReplay}
              title="Phát lại từ đầu (Space)"
              aria-label="Phát lại từ đầu"
              className="flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Từ đầu</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={togglePause}
              title={isPaused ? "Tiếp tục (Space)" : "Tạm dừng (Space)"}
              aria-label={isPaused ? "Tiếp tục phát lại" : "Tạm dừng phát lại"}
              className="rounded-lg border border-slate-700 bg-[#0F141B] p-1.5 text-slate-200 hover:border-[#4C8DF6]"
            >
              {isPaused ? (
                <Play className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              ) : (
                <Pause className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
              )}
            </button>
          )}

          <div className="flex items-center gap-0.5 rounded-lg border border-slate-800 bg-[#0F141B] p-0.5">
            {SPEEDS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setSpeed(s);
                }}
                className={`rounded-md px-1.5 py-0.5 font-mono text-[11px] ${
                  speed === s
                    ? "bg-[#4C8DF6] font-bold text-slate-950"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {s}x
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={stopReplay}
            aria-label="Dừng phát lại"
            className="flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/15 px-2.5 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/25"
          >
            <Square className="h-3 w-3" aria-hidden="true" />
            <span>Dừng</span>
          </button>
        </div>
      </div>

      {/* Progress bar */}
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#0F141B]">
        <div
          className="h-full rounded-full bg-[#4C8DF6] transition-all duration-200"
          style={{ width: `${String(progressPct)}%` }}
        />
      </div>
    </div>
  );
}
