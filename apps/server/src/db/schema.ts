import {
  bigint,
  index,
  integer,
  jsonb,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import type { OfficeEvent } from "@agent-office/protocol";

export const usersTable = pgTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  salt: text("salt").notNull(),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const agentsTable = pgTable("agents", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  role: text("role").notNull(),
  color: text("color").notNull(),
  deskId: text("desk_id").notNull(),
});

export const tasksTable = pgTable(
  "tasks",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().default("user-demo"),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    status: text("status").notNull().default("todo"),
    priority: text("priority").notNull().default("normal"),
    assigneeId: text("assignee_id"),
    tokenBudget: integer("token_budget").notNull().default(40000),
    tokensUsed: integer("tokens_used").notNull().default(0),
    costUsd: real("cost_usd").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("tasks_user_idx").on(table.userId)],
);

export const eventsTable = pgTable(
  "events",
  {
    id: text("id").primaryKey(),
    taskId: text("task_id").notNull(),
    seq: integer("seq").notNull(),
    ts: bigint("ts", { mode: "number" }).notNull(),
    type: text("type").notNull(),
    payload: jsonb("payload").$type<OfficeEvent>().notNull(),
  },
  (table) => [
    index("events_task_seq_idx").on(table.taskId, table.seq),
    index("events_seq_idx").on(table.seq),
  ],
);

export const memoriesTable = pgTable("memories", {
  id: text("id").primaryKey(),
  taskId: text("task_id").notNull(),
  agentId: text("agent_id").notNull(),
  summary: text("summary").notNull(),
  embedding: jsonb("embedding").$type<number[]>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const agentMetricsTable = pgTable(
  "agent_metrics",
  {
    id: text("id").primaryKey(),
    taskId: text("task_id").notNull(),
    userId: text("user_id").notNull().default("user-demo"),
    agentId: text("agent_id").notNull(),
    model: text("model").notNull(),
    inputTokens: integer("input_tokens").notNull().default(0),
    outputTokens: integer("output_tokens").notNull().default(0),
    totalTokens: integer("total_tokens").notNull().default(0),
    costUsd: real("cost_usd").notNull().default(0),
    durationMs: integer("duration_ms").notNull().default(0),
    steps: integer("steps").notNull().default(1),
    toolCalls: integer("tool_calls").notNull().default(0),
    status: text("status").notNull().default("ok"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("agent_metrics_user_idx").on(table.userId),
    index("agent_metrics_agent_idx").on(table.agentId),
  ],
);

export const workspaceFilesTable = pgTable(
  "workspace_files",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().default("user-demo"),
    taskId: text("task_id"),
    path: text("path").notNull(),
    content: text("content").notNull(),
    sizeBytes: integer("size_bytes").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("workspace_files_user_path_uidx").on(table.userId, table.path),
    index("workspace_files_user_idx").on(table.userId),
  ],
);
