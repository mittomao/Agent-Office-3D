import { z } from "zod";

export const AgentRoleSchema = z.enum([
  "director",
  "planner",
  "coder",
  "research",
  "tester",
  "reviewer",
]);
export type AgentRole = z.infer<typeof AgentRoleSchema>;

export const AgentProfileSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  role: AgentRoleSchema,
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Color must be a 6-digit hex string"),
  deskId: z.string().min(1),
});
export type AgentProfile = z.infer<typeof AgentProfileSchema>;

export const AgentStateSchema = z.enum(["idle", "thinking", "walking", "working", "talking"]);
export type AgentState = z.infer<typeof AgentStateSchema>;

export const NamedLocationSchema = z.enum(["desk", "meeting", "lounge"]);
export type NamedLocation = z.infer<typeof NamedLocationSchema>;

export const CoordinatesSchema = z.object({
  x: z.number().finite(),
  z: z.number().finite(),
});
export type Coordinates = z.infer<typeof CoordinatesSchema>;

export const MoveTargetSchema = z.union([NamedLocationSchema, CoordinatesSchema]);
export type MoveTarget = z.infer<typeof MoveTargetSchema>;

export const ToolCallStatusSchema = z.enum(["start", "end"]);
export type ToolCallStatus = z.infer<typeof ToolCallStatusSchema>;

export const TaskStatusSchema = z.enum(["todo", "running", "done", "failed"]);
export type TaskStatus = z.infer<typeof TaskStatusSchema>;

export const TaskPrioritySchema = z.enum(["normal", "important"]);
export type TaskPriority = z.infer<typeof TaskPrioritySchema>;

export const ApprovalStatusSchema = z.enum(["pending", "approved", "denied"]);
export type ApprovalStatus = z.infer<typeof ApprovalStatusSchema>;

export const AgentStateEventSchema = z.object({
  type: z.literal("agent.state"),
  agentId: z.string().min(1),
  state: AgentStateSchema,
});
export type AgentStateEvent = z.infer<typeof AgentStateEventSchema>;

export const AgentMoveToEventSchema = z.object({
  type: z.literal("agent.moveTo"),
  agentId: z.string().min(1),
  target: MoveTargetSchema,
});
export type AgentMoveToEvent = z.infer<typeof AgentMoveToEventSchema>;

export const AgentSayEventSchema = z.object({
  type: z.literal("agent.say"),
  agentId: z.string().min(1),
  to: z.string().min(1).optional(),
  text: z.string().min(1),
});
export type AgentSayEvent = z.infer<typeof AgentSayEventSchema>;

export const ToolCallEventSchema = z.object({
  type: z.literal("tool.call"),
  agentId: z.string().min(1),
  tool: z.string().min(1),
  status: ToolCallStatusSchema,
  summary: z.string().min(1).optional(),
});
export type ToolCallEvent = z.infer<typeof ToolCallEventSchema>;

export const TaskUpdateEventSchema = z.object({
  type: z.literal("task.update"),
  taskId: z.string().min(1),
  title: z.string().min(1),
  status: TaskStatusSchema,
  priority: TaskPrioritySchema.optional(),
  assigneeId: z.string().min(1).optional(),
  tokensUsed: z.number().int().nonnegative().optional(),
  tokenBudget: z.number().int().positive().optional(),
});
export type TaskUpdateEvent = z.infer<typeof TaskUpdateEventSchema>;

export const ApprovalRequestEventSchema = z.object({
  type: z.literal("approval.request"),
  approvalId: z.string().min(1),
  agentId: z.string().min(1),
  tool: z.string().min(1),
  summary: z.string().min(1),
  status: ApprovalStatusSchema,
});
export type ApprovalRequestEvent = z.infer<typeof ApprovalRequestEventSchema>;

export const OfficeEventSchema = z.discriminatedUnion("type", [
  AgentStateEventSchema,
  AgentMoveToEventSchema,
  AgentSayEventSchema,
  ToolCallEventSchema,
  TaskUpdateEventSchema,
  ApprovalRequestEventSchema,
]);
export type OfficeEvent = z.infer<typeof OfficeEventSchema>;

export const EventEnvelopeSchema = z.object({
  id: z.string().min(1),
  ts: z.number().int().nonnegative(),
  seq: z.number().int().nonnegative(),
  event: OfficeEventSchema,
});
export type EventEnvelope = z.infer<typeof EventEnvelopeSchema>;

export function safeParseEventEnvelope(input: unknown) {
  return EventEnvelopeSchema.safeParse(input);
}

export function parseEventEnvelope(input: unknown): EventEnvelope {
  return EventEnvelopeSchema.parse(input);
}
