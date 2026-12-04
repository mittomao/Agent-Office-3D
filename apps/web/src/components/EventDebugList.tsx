import type { EventEnvelope, OfficeEvent } from "@agent-office/protocol";
import { Pause, Play, Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { AGENT_PROFILES } from "../scene/agents/agentStore";

const EVENT_BADGE_STYLES: Record<OfficeEvent["type"], string> = {
  "agent.state": "bg-[#4C8DF6]/20 text-[#4C8DF6] border-[#4C8DF6]/40",
  "agent.moveTo": "bg-[#8B5CF6]/20 text-[#8B5CF6] border-[#8B5CF6]/40",
  "agent.say": "bg-[#5BD68A]/20 text-[#5BD68A] border-[#5BD68A]/40",
  "tool.call": "bg-[#F08A5D]/20 text-[#F08A5D] border-[#F08A5D]/40",
  "task.update": "bg-slate-700/40 text-slate-200 border-slate-500/40",
  "approval.request": "bg-amber-500/20 text-amber-300 border-amber-500/40",
};

const EVENT_TYPE_FILTERS: readonly { value: OfficeEvent["type"] | "all"; label: string }[] = [
  { value: "all", label: "Tất cả" },
  { value: "agent.say", label: "Hội thoại" },
  { value: "tool.call", label: "Công cụ" },
  { value: "task.update", label: "Tác vụ" },
  { value: "approval.request", label: "Phê duyệt" },
  { value: "agent.state", label: "Trạng thái" },
  { value: "agent.moveTo", label: "Di chuyển" },
];

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString("vi-VN", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function getEventAgentId(event: OfficeEvent): string | null {
  if ("agentId" in event) return event.agentId;
  return event.assigneeId ?? null;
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
  const [typeFilter, setTypeFilter] = useState<OfficeEvent["type"] | "all">("all");
  const [agentFilter, setAgentFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [pausedSnapshot, setPausedSnapshot] = useState<EventEnvelope[] | null>(null);

  const isPaused = pausedSnapshot !== null;
  const sourceEvents = pausedSnapshot ?? events;
  const newWhilePaused = isPaused ? Math.max(0, events.length - pausedSnapshot.length) : 0;

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const hasFilters = typeFilter !== "all" || agentFilter !== "all" || normalizedQuery.length > 0;

  const filteredEvents = useMemo(() => {
    return sourceEvents.filter((envelope) => {
      if (typeFilter !== "all" && envelope.event.type !== typeFilter) return false;
      if (agentFilter !== "all" && getEventAgentId(envelope.event) !== agentFilter) return false;
      if (normalizedQuery) {
        const hay =
          `#${String(envelope.seq)} ${envelope.event.type} ${describeEvent(envelope.event)}`.toLowerCase();
        if (!hay.includes(normalizedQuery)) return false;
      }
      return true;
    });
  }, [sourceEvents, typeFilter, agentFilter, normalizedQuery]);

  if (events.length === 0 && !isPaused) {
    return (
      <div className="rounded-xl border border-slate-800 bg-[#1A212C] p-6 text-center text-sm text-slate-400">
        Đang chờ sự kiện từ máy chủ WebSocket...
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col gap-3">
      {/* Filter & search toolbar */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-800 bg-[#1A212C] p-2.5">
        <div className="relative min-w-[200px] flex-1">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
            }}
            placeholder="Tìm trong nhật ký sự kiện..."
            aria-label="Tìm trong nhật ký sự kiện"
            className="w-full rounded-lg border border-slate-700/80 bg-[#0F141B] py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder-slate-500 focus:border-[#4C8DF6] focus:outline-none"
          />
        </div>

        <select
          value={agentFilter}
          onChange={(e) => {
            setAgentFilter(e.target.value);
          }}
          aria-label="Lọc sự kiện theo nhân sự"
          className="rounded-lg border border-slate-700/80 bg-[#0F141B] px-2.5 py-1.5 text-xs text-slate-200 focus:border-[#4C8DF6] focus:outline-none"
        >
          <option value="all">Tất cả nhân sự</option>
          {AGENT_PROFILES.map((agent) => (
            <option key={agent.id} value={agent.id}>
              {agent.name}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => {
            if (isPaused) {
              setPausedSnapshot(null);
            } else {
              setPausedSnapshot(events);
            }
          }}
          className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
            isPaused
              ? "border-amber-500/50 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25"
              : "border-slate-700 bg-[#0F141B] text-slate-200 hover:border-[#4C8DF6]"
          }`}
        >
          {isPaused ? (
            <>
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                Tiếp tục{newWhilePaused > 0 ? ` (+${String(newWhilePaused)})` : ""}
              </span>
            </>
          ) : (
            <>
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tạm dừng</span>
            </>
          )}
        </button>

        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setTypeFilter("all");
              setAgentFilter("all");
              setSearchQuery("");
            }}
            className="flex items-center gap-1 rounded-lg border border-slate-700 bg-[#0F141B] px-2.5 py-1.5 text-xs text-slate-300 hover:border-rose-500/50 hover:text-rose-300"
          >
            <X className="h-3 w-3" aria-hidden="true" />
            <span>Xóa lọc</span>
          </button>
        )}

        <div className="flex w-full flex-wrap items-center gap-1.5 pt-1">
          {EVENT_TYPE_FILTERS.map((item) => {
            const active = typeFilter === item.value;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => {
                  setTypeFilter(item.value);
                }}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                  active
                    ? "border-[#4C8DF6] bg-[#4C8DF6]/20 text-[#4C8DF6]"
                    : "border-slate-800 bg-[#0F141B] text-slate-400 hover:border-slate-700 hover:text-slate-200"
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <span className="ml-auto font-mono text-[11px] text-slate-500">
            {filteredEvents.length}/{sourceEvents.length} sự kiện
          </span>
        </div>
      </div>

      {/* Event list */}
      <div className="min-h-0 flex-1 overflow-y-auto pr-1">
        {filteredEvents.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 bg-[#1A212C]/50 p-6 text-center text-xs text-slate-400">
            Không tìm thấy sự kiện phù hợp với bộ lọc hiện tại.
          </div>
        ) : (
          <ul className="space-y-2">
            {filteredEvents.map((envelope) => (
              <li
                key={envelope.id}
                className="rounded-xl border border-slate-800 bg-[#1A212C] px-4 py-2.5 text-xs transition hover:border-slate-700"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] text-slate-500">#{envelope.seq}</span>
                    <span
                      className={`rounded border px-2 py-0.5 font-mono text-[11px] ${EVENT_BADGE_STYLES[envelope.event.type]}`}
                    >
                      {envelope.event.type}
                    </span>
                    <span className="text-slate-100">{describeEvent(envelope.event)}</span>
                  </div>
                  <span className="font-mono text-[11px] text-slate-500">
                    {formatTime(envelope.ts)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
