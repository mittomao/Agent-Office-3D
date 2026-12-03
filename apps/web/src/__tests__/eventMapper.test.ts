import { beforeEach, describe, expect, it } from "vitest";
import { agentRuntimes } from "../scene/agents/agentStore";
import { mapEventToAgentActions } from "../scene/agents/eventMapper";

describe("mapEventToAgentActions", () => {
  beforeEach(() => {
    for (const runtime of Object.values(agentRuntimes)) {
      runtime.queue.length = 0;
      runtime.activeCommand = null;
    }
  });

  it("maps named moveTo targets to moveTo + sit commands", () => {
    mapEventToAgentActions({ type: "agent.moveTo", agentId: "coder", target: "meeting" });
    const queue = agentRuntimes.coder?.queue ?? [];
    expect(queue).toHaveLength(2);
    expect(queue[0]).toEqual({ type: "moveTo", target: "meeting-2" });
    expect(queue[1]).toEqual({ type: "sit" });
  });

  it("maps raw coordinates moveTo without sitting", () => {
    mapEventToAgentActions({
      type: "agent.moveTo",
      agentId: "planner",
      target: { x: 2.5, z: -1.5 },
    });
    const queue = agentRuntimes.planner?.queue ?? [];
    expect(queue).toEqual([{ type: "moveTo", target: { x: 2.5, z: -1.5 } }]);
  });

  it("maps agent.state, agent.say, and tool.call events", () => {
    mapEventToAgentActions({ type: "agent.state", agentId: "research", state: "thinking" });
    mapEventToAgentActions({ type: "tool.call", agentId: "research", tool: "read_file", status: "start" });
    mapEventToAgentActions({ type: "tool.call", agentId: "research", tool: "read_file", status: "end" });
    mapEventToAgentActions({ type: "agent.say", agentId: "research", text: "Xong rồi!" });

    expect(agentRuntimes.research?.queue).toEqual([
      { type: "setState", state: "thinking" },
      { type: "setState", state: "working" },
      { type: "setState", state: "thinking" },
      { type: "say", text: "Xong rồi!" },
    ]);
  });
});
