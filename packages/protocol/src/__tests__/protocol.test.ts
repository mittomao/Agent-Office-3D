import { describe, expect, it } from "vitest";
import {
  AgentProfileSchema,
  EventEnvelopeSchema,
  parseEventEnvelope,
  safeParseEventEnvelope,
} from "../index.js";

describe("packages/protocol", () => {
  describe("AgentProfileSchema", () => {
    it("parses a valid agent profile", () => {
      const profile = AgentProfileSchema.parse({
        id: "agent-director",
        name: "Giám đốc",
        role: "director",
        color: "#F59E0B",
        deskId: "desk-5",
      });

      expect(profile.role).toBe("director");
      expect(profile.color).toBe("#F59E0B");
    });

    it("rejects invalid role or color", () => {
      expect(() =>
        AgentProfileSchema.parse({
          id: "agent-1",
          name: "Unknown",
          role: "manager",
          color: "blue",
          deskId: "desk-1",
        }),
      ).toThrow();
    });
  });

  describe("EventEnvelopeSchema", () => {
    it("parses all valid event types", () => {
      const validEnvelopes = [
        {
          id: "evt-1",
          ts: 1733200000000,
          seq: 1,
          event: { type: "agent.state", agentId: "planner", state: "thinking" },
        },
        {
          id: "evt-2",
          ts: 1733200001000,
          seq: 2,
          event: { type: "agent.moveTo", agentId: "coder", target: "desk" },
        },
        {
          id: "evt-3",
          ts: 1733200002000,
          seq: 3,
          event: { type: "agent.moveTo", agentId: "research", target: { x: 4.5, z: -2 } },
        },
        {
          id: "evt-4",
          ts: 1733200003000,
          seq: 4,
          event: {
            type: "agent.say",
            agentId: "planner",
            to: "coder",
            text: "Hãy triển khai API WebSocket.",
          },
        },
        {
          id: "evt-5",
          ts: 1733200004000,
          seq: 5,
          event: {
            type: "tool.call",
            agentId: "coder",
            tool: "write_file",
            status: "start",
            summary: "Tạo server.ts",
          },
        },
        {
          id: "evt-6",
          ts: 1733200005000,
          seq: 6,
          event: {
            type: "task.update",
            taskId: "task-1",
            title: "Thiết lập WebSocket",
            status: "running",
            priority: "important",
            assigneeId: "director",
          },
        },
      ];

      for (const raw of validEnvelopes) {
        const parsed = parseEventEnvelope(raw);
        expect(parsed.id).toBe(raw.id);
        expect(parsed.seq).toBe(raw.seq);
      }
    });

    it("rejects unknown event type", () => {
      const result = safeParseEventEnvelope({
        id: "evt-bad-1",
        ts: 1733200000000,
        seq: 1,
        event: { type: "agent.jump", agentId: "coder" },
      });

      expect(result.success).toBe(false);
    });

    it("rejects invalid agent state", () => {
      const result = EventEnvelopeSchema.safeParse({
        id: "evt-bad-2",
        ts: 1733200000000,
        seq: 1,
        event: { type: "agent.state", agentId: "coder", state: "sleeping" },
      });

      expect(result.success).toBe(false);
    });

    it("rejects invalid moveTo target", () => {
      const result = safeParseEventEnvelope({
        id: "evt-bad-3",
        ts: 1733200000000,
        seq: 1,
        event: { type: "agent.moveTo", agentId: "coder", target: "kitchen" },
      });

      expect(result.success).toBe(false);
    });

    it("rejects negative seq or non-integer ts", () => {
      const result = safeParseEventEnvelope({
        id: "evt-bad-4",
        ts: 123.45,
        seq: -1,
        event: { type: "agent.state", agentId: "coder", state: "idle" },
      });

      expect(result.success).toBe(false);
    });

    it("rejects empty text in agent.say", () => {
      const result = safeParseEventEnvelope({
        id: "evt-bad-5",
        ts: 1733200000000,
        seq: 1,
        event: { type: "agent.say", agentId: "coder", text: "" },
      });

      expect(result.success).toBe(false);
    });
  });
});
