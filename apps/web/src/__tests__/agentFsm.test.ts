import { describe, expect, it } from "vitest";
import {
  agentRuntimes,
  moveTo,
  say,
  sit,
  stepAgentRuntime,
} from "../scene/agents/agentStore";
import { ANCHORS } from "../scene/layout";

describe("agent FSM and command queue", () => {
  it("executes moveTo -> sit -> say sequentially", () => {
    const planner = agentRuntimes.planner;
    expect(planner).toBeDefined();
    if (!planner) return;

    planner.queue.length = 0;
    planner.activeCommand = null;

    moveTo("planner", "lounge-1");
    sit("planner");
    say("planner", "Đang nghỉ ngơi.");

    expect(planner.queue).toHaveLength(3);

    const all = Object.values(agentRuntimes);
    let now = 1000;
    let sawSpeech = false;
    for (let i = 0; i < 300; i += 1) {
      now += 50;
      stepAgentRuntime(planner, 0.05, now, all);
      if (planner.speechText === "Đang nghỉ ngơi.") {
        sawSpeech = true;
      }
    }

    expect(planner.x).toBeCloseTo(ANCHORS["lounge-1"].position[0], 1);
    expect(planner.z).toBeCloseTo(ANCHORS["lounge-1"].position[2], 1);
    expect(planner.isSeated).toBe(true);
    expect(sawSpeech).toBe(true);
    expect(planner.speechText).toBeNull();
  });
});
