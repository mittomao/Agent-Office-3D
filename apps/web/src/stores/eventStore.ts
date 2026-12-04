import type { EventEnvelope, TaskUpdateEvent } from "@agent-office/protocol";
import { create } from "zustand";

export type ConnectionStatus = "connecting" | "connected" | "disconnected" | "error";

export interface ApiTaskSummary {
  id: string;
  title: string;
  status: "todo" | "running" | "done" | "failed";
  priority?: "normal" | "important";
  assigneeId: string | null;
  tokenBudget: number;
  tokensUsed: number;
}

const MAX_EVENTS = 200;

interface EventStoreState {
  status: ConnectionStatus;
  events: EventEnvelope[];
  lastSeq: number;
  tasks: Record<string, TaskUpdateEvent>;
  apiTasks: ApiTaskSummary[];
  agentTools: Record<string, string>;
  invalidCount: number;
  setStatus: (status: ConnectionStatus) => void;
  setApiTasks: (tasks: ApiTaskSummary[]) => void;
  addEvent: (envelope: EventEnvelope) => void;
  incrementInvalid: () => void;
  clearEvents: () => void;
}

export const useEventStore = create<EventStoreState>((set) => ({
  status: "disconnected",
  events: [],
  lastSeq: 0,
  tasks: {},
  apiTasks: [],
  agentTools: {},
  invalidCount: 0,
  setStatus: (status) => {
    set({ status });
  },
  setApiTasks: (apiTasks) => {
    set({ apiTasks });
  },
  addEvent: (envelope) => {
    set((state) => {
      if (state.events.some((existing) => existing.id === envelope.id)) {
        return state;
      }
      const nextEvents = [envelope, ...state.events].slice(0, MAX_EVENTS);
      const nextLastSeq = Math.max(state.lastSeq, envelope.seq);
      const nextTasks =
        envelope.event.type === "task.update"
          ? { ...state.tasks, [envelope.event.taskId]: envelope.event }
          : state.tasks;

      let nextAgentTools = state.agentTools;
      if (envelope.event.type === "tool.call") {
        const { agentId, tool, status, summary } = envelope.event;
        nextAgentTools = {
          ...state.agentTools,
          [agentId]: status === "start" ? summary ?? `Đang chạy ${tool}` : summary ?? tool,
        };
      }

      return {
        events: nextEvents,
        lastSeq: nextLastSeq,
        tasks: nextTasks,
        agentTools: nextAgentTools,
      };
    });
  },
  incrementInvalid: () => {
    set((state) => ({ invalidCount: state.invalidCount + 1 }));
  },
  clearEvents: () => {
    set({ events: [], lastSeq: 0, tasks: {}, agentTools: {}, invalidCount: 0 });
  },
}));
