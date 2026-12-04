import {
  bigint,
  index,
  integer,
  jsonb,
  pgTable,
  real,
  text,
  timestamp,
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
