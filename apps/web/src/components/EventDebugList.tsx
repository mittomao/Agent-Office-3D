import type { EventEnvelope, OfficeEvent } from "@agent-office/protocol";

const EVENT_BADGE_STYLES: Record<OfficeEvent["type"], string> = {
  "agent.state": "bg-[#4C8DF6]/20 text-[#4C8DF6] border-[#4C8DF6]/40",
  "agent.moveTo": "bg-[#8B5CF6]/20 text-[#8B5CF6] border-[#8B5CF6]/40",
  "agent.say": "bg-[#5BD68A]/20 text-[#5BD68A] border-[#5BD68A]/40",
  "tool.call": "bg-[#F08A5D]/20 text-[#F08A5D] border-[#F08A5D]/40",
  "task.update": "bg-slate-700/40 text-slate-200 border-slate-500/40",
  "approval.request": "bg-amber-500/20 text-amber-300 border-amber-500/40",
};

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString("vi-VN", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function describeEvent(event: OfficeEvent): string {
  switch (event.type) {
    case "agent.state":
      return `${event.agentId} → trạng thái: ${event.state}`;
    case "agent.moveTo": {
      const targetLabel =
        typeof event.target === "string"
          ? event.target
          : `(${String(event.target.x)}, ${String(event.target.z)})`;
      return `${event.agentId} → di chuyển tới: ${targetLabel}`;
    }
    case "agent.say":
      return `${event.agentId}${event.to ? ` → ${event.to}` : ""}: "${event.text}"`;
    case "tool.call":
      return `${event.agentId} gọi ${event.tool} [${event.status}]${event.summary ? ` — ${event.summary}` : ""}`;
    case "task.update":
      return `[${event.taskId}] ${event.title} → ${event.status}${event.assigneeId ? ` (${event.assigneeId})` : ""}`;
    case "approval.request":
      return `${event.agentId} xin duyệt ${event.tool} [${event.status}] — ${event.summary}`;
  }
}

interface EventDebugListProps {
  events: EventEnvelope[];
}

export function EventDebugList({ events }: EventDebugListProps) {
  if (events.length === 0) {
    return (
      <div className="rounded-lg border border-slate-800 bg-[#1A212C] p-6 text-center text-sm text-slate-400">
        Đang chờ sự kiện từ máy chủ WebSocket...
      </div>
    );
  }

  return (
    <ul className="space-y-2">
      {events.map((envelope) => (
        <li
          key={envelope.id}
          className="rounded-lg border border-slate-800 bg-[#1A212C] px-4 py-3 text-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs text-slate-400">#{envelope.seq}</span>
              <span
                className={`rounded border px-2 py-0.5 font-mono text-xs ${EVENT_BADGE_STYLES[envelope.event.type]}`}
              >
                {envelope.event.type}
              </span>
              <span className="text-slate-100">{describeEvent(envelope.event)}</span>
            </div>
            <span className="font-mono text-xs text-slate-500">{formatTime(envelope.ts)}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}
