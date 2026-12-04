import { Pause, Play, Square } from "lucide-react";
import { useEffect } from "react";
import { mapEventToAgentActions } from "../../scene/agents/eventMapper";
import { useReplayStore, type ReplaySpeed } from "../../stores/replayStore";

const SPEEDS: readonly ReplaySpeed[] = [1, 2, 4];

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
  const stopReplay = useReplayStore((s) => s.stopReplay);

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

  if (!isReplaying) return null;

  return (
    <div
      role="region"
      aria-label="Điều khiển phát lại sự kiện"
      className="fixed left-1/2 top-4 z-30 flex -translate-x-1/2 items-center gap-3 rounded-2xl border border-[#4C8DF6]/50 bg-[#1A212C]/95 px-4 py-2 text-xs text-slate-100 shadow-2xl backdrop-blur"
    >
      <div className="max-w-[200px] truncate font-semibold text-[#4C8DF6]">
        Phát lại: {taskTitle}
      </div>
      <span className="font-mono text-[11px] text-slate-400">
        {Math.min(currentIndex, events.length)}/{events.length}
      </span>

      <button
        type="button"
        onClick={togglePause}
        aria-label={isPaused ? "Tiếp tục phát lại" : "Tạm dừng phát lại"}
        className="rounded-lg border border-slate-700 bg-[#0F141B] p-1.5 text-slate-200 hover:border-[#4C8DF6]"
      >
        {isPaused ? (
          <Play className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
        ) : (
          <Pause className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
        )}
      </button>

      <div className="flex items-center gap-1">
        {SPEEDS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => {
              setSpeed(s);
            }}
            className={`rounded-md px-2 py-1 font-mono text-[11px] ${
              speed === s
                ? "bg-[#4C8DF6] font-bold text-slate-950"
                : "bg-[#0F141B] text-slate-400 hover:text-slate-200"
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
  );
}
