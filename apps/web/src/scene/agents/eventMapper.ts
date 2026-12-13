import type { OfficeEvent } from "@agent-office/protocol";
import type { AnchorId } from "../layout";
import {
  AGENT_PROFILES,
  moveTo,
  say,
  setState,
  sit,
  stand,
} from "./agentStore";

const MEETING_SEATS: Record<string, AnchorId> = {
  director: "meeting-3",
  planner: "meeting-1",
  coder: "meeting-2",
  research: "meeting-4",
  reviewer: "meeting-5",
  tester: "meeting-6",
};

const LOUNGE_SPOTS: Record<string, AnchorId> = {
  director: "lounge-1",
  planner: "lounge-1",
  coder: "lounge-2",
  research: "lounge-1",
  reviewer: "lounge-2",
  tester: "lounge-2",
};

function resolveDeskAnchor(agentId: string): AnchorId {
  const profile = AGENT_PROFILES.find((p) => p.id === agentId);
  return (profile?.deskId as AnchorId | undefined) ?? "desk-1";
}

export function mapEventToAgentActions(event: OfficeEvent): void {
  switch (event.type) {
    case "agent.moveTo": {
      if (event.target === "desk") {
        moveTo(event.agentId, resolveDeskAnchor(event.agentId));
        sit(event.agentId);
      } else if (event.target === "meeting") {
        moveTo(event.agentId, MEETING_SEATS[event.agentId] ?? "meeting-1");
        sit(event.agentId);
      } else if (event.target === "lounge") {
        moveTo(event.agentId, LOUNGE_SPOTS[event.agentId] ?? "lounge-1");
        sit(event.agentId);
      } else {
        moveTo(event.agentId, event.target);
      }
      break;
    }
    case "agent.state": {
      if (event.state === "walking") {
        stand(event.agentId);
      } else {
        setState(event.agentId, event.state);
      }
      break;
    }
    case "agent.say": {
      say(event.agentId, event.text);
      break;
    }
    case "tool.call": {
      if (event.status === "start") {
        setState(event.agentId, "working");
      } else {
        setState(event.agentId, "thinking");
      }
      break;
    }
    case "task.update": {
      break;
    }
    case "approval.request": {
      if (event.status === "pending") {
        setState(event.agentId, "thinking");
        say(event.agentId, `Chờ duyệt: ${event.summary}`);
      } else if (event.status === "denied") {
        say(event.agentId, "Thao tác đã bị từ chối.");
      }
      break;
    }
  }
}
