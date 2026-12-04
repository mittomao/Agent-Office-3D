import type { ApprovalRequestEvent, EventEnvelope, TaskUpdateEvent } from "@agent-office/protocol";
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

export interface ServerModeInfo {
  mockMode: boolean;
  model: string;
}

interface EventStoreState {
  status: ConnectionStatus;
  serverMode: ServerModeInfo | null;
  events: EventEnvelope[];
  lastSeq: number;
  tasks: Record<string, TaskUpdateEvent>;
  apiTasks: ApiTaskSummary[];
  agentTools: Record<string, string>;
  pendingApprovals: ApprovalRequestEvent[];
  invalidCount: number;
  setStatus: (status: ConnectionStatus) => void;
  setServerMode: (mode: ServerModeInfo) => void;
  setApiTasks: (tasks: ApiTaskSummary[]) => void;
  addEvent: (envelope: EventEnvelope) => void;
  dismissApproval: (approvalId: string) => void;
  incrementInvalid: () => void;
  clearEvents: () => void;
}

export const useEventStore = create<EventStoreState>((set) => ({
  status: "disconnected",
  serverMode: null,
  events: [],
  lastSeq: 0,
  tasks: {},
  apiTasks: [],
  agentTools: {},
  pendingApprovals: [],
  invalidCount: 0,
  setStatus: (status) => {
    set({ status });
  },
  setServerMode: (serverMode) => {
    set({ serverMode });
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

      let nextApprovals = state.pendingApprovals;
      if (envelope.event.type === "approval.request") {
        const apr = envelope.event;
        if (apr.status === "pending") {
          if (!nextApprovals.some((a) => a.approvalId === apr.approvalId)) {
            nextApprovals = [...nextApprovals, apr];
          }
        } else {
          nextApprovals = nextApprovals.filter((a) => a.approvalId !== apr.approvalId);
        }
      }

      return {
        events: nextEvents,
        lastSeq: nextLastSeq,
        tasks: nextTasks,
        agentTools: nextAgentTools,
        pendingApprovals: nextApprovals,
      };
    });
  },
  incrementInvalid: () => {
    set((state) => ({ invalidCount: state.invalidCount + 1 }));
  },
  dismissApproval: (approvalId) => {
    set((state) => ({
      pendingApprovals: state.pendingApprovals.filter((a) => a.approvalId !== approvalId),
    }));
  },
  clearEvents: () => {
    set({
      events: [],
      lastSeq: 0,
      tasks: {},
      agentTools: {},
      pendingApprovals: [],
      invalidCount: 0,
    });
  },
}));
