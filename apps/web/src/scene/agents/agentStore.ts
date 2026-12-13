import type { AgentProfile } from "@agent-office/protocol";
import { create } from "zustand";
import { ANCHORS, type AnchorId } from "../layout";
import { findPath, resolveTargetPoint, type Point2D } from "../navigation/pathfinding";

export type RobotFsmState = "idle" | "walking" | "sitting" | "working" | "talking" | "thinking";

export type AgentCommand =
  | { type: "moveTo"; target: AnchorId | Point2D }
  | { type: "sit" }
  | { type: "stand" }
  | { type: "say"; text: string }
  | { type: "setState"; state: RobotFsmState };

export const AGENT_PROFILES: readonly AgentProfile[] = [
  { id: "director", name: "Manager", role: "director", color: "#F59E0B", deskId: "desk-5" },
  { id: "planner", name: "Planner", role: "planner", color: "#4C8DF6", deskId: "desk-1" },
  { id: "coder", name: "Coder", role: "coder", color: "#5BD68A", deskId: "desk-2" },
  { id: "research", name: "Research", role: "research", color: "#8B5CF6", deskId: "desk-3" },
  { id: "tester", name: "Tester", role: "tester", color: "#06B6D4", deskId: "desk-6" },
  { id: "reviewer", name: "Reviewer", role: "reviewer", color: "#F08A5D", deskId: "desk-4" },
];

export interface AgentRuntime {
  id: string;
  x: number;
  z: number;
  rotationY: number;
  state: RobotFsmState;
  isSeated: boolean;
  path: Point2D[];
  targetRotationY: number | null;
  activeCommand: AgentCommand | null;
  queue: AgentCommand[];
  speechText: string | null;
  speechExpiresAt: number;
  talkTimer: number;
}

export interface AgentUiSnapshot {
  state: RobotFsmState;
  speechText: string | null;
}

interface AgentUiStore {
  snapshots: Record<string, AgentUiSnapshot>;
  updateSnapshot: (agentId: string, snapshot: AgentUiSnapshot) => void;
}

export const useAgentUiStore = create<AgentUiStore>((set) => ({
  snapshots: Object.fromEntries(
    AGENT_PROFILES.map((p, idx) => [
      p.id,
      { state: idx < 2 ? "working" : "sitting", speechText: null },
    ]),
  ),
  updateSnapshot: (agentId, snapshot) => {
    set((prev) => {
      const current = prev.snapshots[agentId];
      if (current && current.state === snapshot.state && current.speechText === snapshot.speechText) {
        return prev;
      }
      return {
        snapshots: {
          ...prev.snapshots,
          [agentId]: snapshot,
        },
      };
    });
  },
}));

function createInitialRuntimes(): Record<string, AgentRuntime> {
  const runtimes: Record<string, AgentRuntime> = {};
  for (const [idx, profile] of AGENT_PROFILES.entries()) {
    const anchor = ANCHORS[profile.deskId as AnchorId];
    runtimes[profile.id] = {
      id: profile.id,
      x: anchor.position[0],
      z: anchor.position[2],
      rotationY: anchor.rotationY,
      state: idx < 2 ? "working" : "sitting",
      isSeated: true,
      path: [],
      targetRotationY: null,
      activeCommand: null,
      queue: [],
      speechText: null,
      speechExpiresAt: 0,
      talkTimer: 0,
    };
  }
  return runtimes;
}

export const agentRuntimes: Record<string, AgentRuntime> = createInitialRuntimes();

function syncUi(runtime: AgentRuntime): void {
  useAgentUiStore.getState().updateSnapshot(runtime.id, {
    state: runtime.state,
    speechText: runtime.speechText,
  });
}

export function enqueueCommand(agentId: string, command: AgentCommand): void {
  const runtime = agentRuntimes[agentId];
  if (!runtime) return;
  runtime.queue.push(command);
}

export function moveTo(agentId: string, target: AnchorId | Point2D): void {
  enqueueCommand(agentId, { type: "moveTo", target });
}

export function sit(agentId: string): void {
  enqueueCommand(agentId, { type: "sit" });
}

export function stand(agentId: string): void {
  enqueueCommand(agentId, { type: "stand" });
}

export function say(agentId: string, text: string): void {
  enqueueCommand(agentId, { type: "say", text });
}

export function setState(agentId: string, state: RobotFsmState): void {
  enqueueCommand(agentId, { type: "setState", state });
}

function startNextCommand(runtime: AgentRuntime, nowMs: number): void {
  const next = runtime.queue.shift();
  if (!next) {
    runtime.activeCommand = null;
    return;
  }

  runtime.activeCommand = next;

  switch (next.type) {
    case "stand": {
      runtime.isSeated = false;
      runtime.state = "idle";
      runtime.activeCommand = null;
      syncUi(runtime);
      break;
    }
    case "sit": {
      runtime.isSeated = true;
      runtime.state = "sitting";
      runtime.activeCommand = null;
      syncUi(runtime);
      break;
    }
    case "setState": {
      if (next.state === "idle" && runtime.isSeated) {
        runtime.state = "sitting";
      } else {
        runtime.state = next.state;
      }
      if (next.state === "sitting" || next.state === "working") {
        runtime.isSeated = true;
      } else if (next.state === "walking") {
        runtime.isSeated = false;
      }
      runtime.activeCommand = null;
      syncUi(runtime);
      break;
    }
    case "say": {
      runtime.speechText = next.text;
      runtime.speechExpiresAt = nowMs + 4000;
      runtime.state = "talking";
      runtime.talkTimer = 1.6;
      syncUi(runtime);
      break;
    }
    case "moveTo": {
      runtime.isSeated = false;
      const resolved = resolveTargetPoint(next.target);
      runtime.path = findPath({ x: runtime.x, z: runtime.z }, resolved.point);
      runtime.targetRotationY = resolved.rotationY ?? null;
      runtime.state = "walking";
      syncUi(runtime);
      break;
    }
  }
}

function shortestAngleDiff(from: number, to: number): number {
  let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

const WALK_SPEED = 2.4;
const TURN_SPEED = 10;

export function stepAgentRuntime(
  runtime: AgentRuntime,
  deltaSec: number,
  nowMs: number,
  allRuntimes: readonly AgentRuntime[],
): void {
  if (runtime.speechText !== null && nowMs >= runtime.speechExpiresAt) {
    runtime.speechText = null;
    syncUi(runtime);
  }

  if (!runtime.activeCommand && runtime.queue.length > 0) {
    startNextCommand(runtime, nowMs);
  }

  const cmd = runtime.activeCommand;
  if (!cmd) return;

  if (cmd.type === "say") {
    runtime.talkTimer -= deltaSec;
    if (runtime.talkTimer <= 0) {
      runtime.activeCommand = null;
      runtime.state = runtime.isSeated ? "sitting" : "idle";
      syncUi(runtime);
    }
    return;
  }

  if (cmd.type === "moveTo") {
    const waypoint = runtime.path[0];
    if (!waypoint) {
      if (runtime.targetRotationY !== null) {
        runtime.rotationY = runtime.targetRotationY;
      }
      runtime.activeCommand = null;
      runtime.state = "idle";
      syncUi(runtime);
      return;
    }

    let dx = waypoint.x - runtime.x;
    let dz = waypoint.z - runtime.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 0.08) {
      runtime.x = waypoint.x;
      runtime.z = waypoint.z;
      runtime.path.shift();
      if (runtime.path.length === 0) {
        if (runtime.targetRotationY !== null) {
          runtime.rotationY = runtime.targetRotationY;
        }
        runtime.activeCommand = null;
        runtime.state = "idle";
        syncUi(runtime);
      }
      return;
    }

    // Simple local separation from other agents
    let sepX = 0;
    let sepZ = 0;
    for (const other of allRuntimes) {
      if (other.id === runtime.id) continue;
      const ox = runtime.x - other.x;
      const oz = runtime.z - other.z;
      const od = Math.hypot(ox, oz);
      if (od > 0.001 && od < 0.75) {
        const push = (0.75 - od) * 1.4;
        sepX += (ox / od) * push;
        sepZ += (oz / od) * push;
      }
    }

    const dirX = dx / dist + sepX * 0.35;
    const dirZ = dz / dist + sepZ * 0.35;
    const norm = Math.hypot(dirX, dirZ) || 1;
    dx = (dirX / norm) * Math.min(dist, WALK_SPEED * deltaSec);
    dz = (dirZ / norm) * Math.min(dist, WALK_SPEED * deltaSec);

    runtime.x += dx;
    runtime.z += dz;

    const desiredYaw = Math.atan2(dirX, dirZ);
    const diff = shortestAngleDiff(runtime.rotationY, desiredYaw);
    runtime.rotationY += diff * Math.min(1, TURN_SPEED * deltaSec);
  }
}
