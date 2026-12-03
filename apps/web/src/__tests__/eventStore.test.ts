import { beforeEach, describe, expect, it } from "vitest";
import { useEventStore } from "../stores/eventStore";

describe("useEventStore", () => {
  beforeEach(() => {
    useEventStore.getState().clearEvents();
    useEventStore.getState().setStatus("disconnected");
  });

  it("adds valid events in newest-first order, tracks lastSeq, and deduplicates by id", () => {
    const store = useEventStore.getState();

    store.addEvent({
      id: "e-1",
      ts: 1000,
      seq: 1,
      event: { type: "agent.state", agentId: "planner", state: "thinking" },
    });
    store.addEvent({
      id: "e-2",
      ts: 2000,
      seq: 2,
      event: {
        type: "task.update",
        taskId: "task-1",
        title: "Kiểm tra kết nối",
        status: "running",
        assigneeId: "planner",
      },
    });
    store.addEvent({
      id: "e-1",
      ts: 1000,
      seq: 1,
      event: { type: "agent.state", agentId: "planner", state: "thinking" },
    });

    const state = useEventStore.getState();
    expect(state.events).toHaveLength(2);
    expect(state.events[0]?.id).toBe("e-2");
    expect(state.events[1]?.id).toBe("e-1");
    expect(state.lastSeq).toBe(2);
    expect(state.tasks["task-1"]?.status).toBe("running");
  });

  it("tracks invalid message count and clears state", () => {
    const store = useEventStore.getState();
    store.incrementInvalid();
    store.incrementInvalid();
    expect(useEventStore.getState().invalidCount).toBe(2);

    store.clearEvents();
    expect(useEventStore.getState().invalidCount).toBe(0);
    expect(useEventStore.getState().lastSeq).toBe(0);
    expect(useEventStore.getState().events).toHaveLength(0);
  });
});
