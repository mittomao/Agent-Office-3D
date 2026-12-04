import { randomUUID } from "node:crypto";
import { parseEventEnvelope, type EventEnvelope, type OfficeEvent } from "@agent-office/protocol";
import { asc, desc, eq, gt } from "drizzle-orm";
import type { AppDatabase } from "./client.js";
import { eventsTable, tasksTable } from "./schema.js";

export type EventPublisher = (envelope: EventEnvelope) => Promise<void> | void;

export interface TaskRecord {
  id: string;
  userId: string;
  title: string;
  description: string;
  status: "todo" | "running" | "done" | "failed";
  priority: "normal" | "important";
  assigneeId: string | null;
  tokenBudget: number;
  tokensUsed: number;
  costUsd: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTaskInput {
  id: string;
  userId?: string;
  title: string;
  description: string;
  priority: "normal" | "important";
  tokenBudget: number;
  assigneeId?: string | null;
}

export interface OfficeStore {
  appendEvent: (taskId: string, event: OfficeEvent) => Promise<EventEnvelope>;
  getEventsSince: (lastSeq: number, limit?: number) => Promise<EventEnvelope[]>;
  getTaskEvents: (taskId: string) => Promise<EventEnvelope[]>;
  createTask: (input: CreateTaskInput) => Promise<TaskRecord>;
  listTasks: (userId?: string) => Promise<TaskRecord[]>;
  getTask: (taskId: string) => Promise<TaskRecord | null>;
  updateTask: (
    taskId: string,
    patch: Partial<Pick<TaskRecord, "status" | "assigneeId" | "tokensUsed" | "tokenBudget" | "costUsd">>,
  ) => Promise<TaskRecord | null>;
  deleteTask: (taskId: string) => Promise<boolean>;
}

export class InMemoryOfficeStore implements OfficeStore {
  private seq = 0;
  private readonly events: { taskId: string; envelope: EventEnvelope }[] = [];
  private readonly tasks = new Map<string, TaskRecord>();
  private readonly onPublish?: EventPublisher;

  constructor(onPublish?: EventPublisher) {
    this.onPublish = onPublish;
  }

  async appendEvent(taskId: string, event: OfficeEvent): Promise<EventEnvelope> {
    this.seq += 1;
    const envelope = parseEventEnvelope({
      id: randomUUID(),
      ts: Date.now(),
      seq: this.seq,
      event,
    });
    this.events.push({ taskId, envelope });
    await this.onPublish?.(envelope);
    return envelope;
  }

  getEventsSince(lastSeq: number, limit = 500): Promise<EventEnvelope[]> {
    return Promise.resolve(
      this.events
        .filter((item) => item.envelope.seq > lastSeq)
        .slice(0, limit)
        .map((item) => item.envelope),
    );
  }

  getTaskEvents(taskId: string): Promise<EventEnvelope[]> {
    return Promise.resolve(
      this.events.filter((item) => item.taskId === taskId).map((item) => item.envelope),
    );
  }

  createTask(input: CreateTaskInput): Promise<TaskRecord> {
    const now = new Date().toISOString();
    const record: TaskRecord = {
      id: input.id,
      userId: input.userId ?? "user-demo",
      title: input.title,
      description: input.description,
      status: "todo",
      priority: input.priority,
      assigneeId: input.assigneeId ?? null,
      tokenBudget: input.tokenBudget,
      tokensUsed: 0,
      costUsd: 0,
      createdAt: now,
      updatedAt: now,
    };
    this.tasks.set(record.id, record);
    return Promise.resolve(record);
  }

  listTasks(userId?: string): Promise<TaskRecord[]> {
    const all = [...this.tasks.values()];
    const filtered = userId ? all.filter((t) => t.userId === userId) : all;
    return Promise.resolve(
      filtered.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    );
  }

  getTask(taskId: string): Promise<TaskRecord | null> {
    return Promise.resolve(this.tasks.get(taskId) ?? null);
  }

  updateTask(
    taskId: string,
    patch: Partial<Pick<TaskRecord, "status" | "assigneeId" | "tokensUsed" | "tokenBudget" | "costUsd">>,
  ): Promise<TaskRecord | null> {
    const existing = this.tasks.get(taskId);
    if (!existing) return Promise.resolve(null);
    const updated: TaskRecord = {
      ...existing,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    this.tasks.set(taskId, updated);
    return Promise.resolve(updated);
  }

  deleteTask(taskId: string): Promise<boolean> {
    if (!this.tasks.has(taskId)) return Promise.resolve(false);
    this.tasks.delete(taskId);
    for (let i = this.events.length - 1; i >= 0; i -= 1) {
      if (this.events[i]?.taskId === taskId) {
        this.events.splice(i, 1);
      }
    }
    return Promise.resolve(true);
  }
}

export class PostgresOfficeStore implements OfficeStore {
  private readonly db: AppDatabase;
  private readonly onPublish?: EventPublisher;
  private seqInitialized = false;
  private currentSeq = 0;

  constructor(db: AppDatabase, onPublish?: EventPublisher) {
    this.db = db;
    this.onPublish = onPublish;
  }

  private async nextSeq(): Promise<number> {
    if (!this.seqInitialized) {
      const latest = await this.db
        .select({ seq: eventsTable.seq })
        .from(eventsTable)
        .orderBy(desc(eventsTable.seq))
        .limit(1);
      this.currentSeq = latest[0]?.seq ?? 0;
      this.seqInitialized = true;
    }
    this.currentSeq += 1;
    return this.currentSeq;
  }

  async appendEvent(taskId: string, event: OfficeEvent): Promise<EventEnvelope> {
    const seq = await this.nextSeq();
    const envelope = parseEventEnvelope({
      id: randomUUID(),
      ts: Date.now(),
      seq,
      event,
    });
    await this.db.insert(eventsTable).values({
      id: envelope.id,
      taskId,
      seq: envelope.seq,
      ts: envelope.ts,
      type: envelope.event.type,
      payload: envelope.event,
    });
    await this.onPublish?.(envelope);
    return envelope;
  }

  async getEventsSince(lastSeq: number, limit = 500): Promise<EventEnvelope[]> {
    const rows = await this.db
      .select()
      .from(eventsTable)
      .where(gt(eventsTable.seq, lastSeq))
      .orderBy(asc(eventsTable.seq))
      .limit(limit);

    return rows.map((row) =>
      parseEventEnvelope({
        id: row.id,
        ts: row.ts,
        seq: row.seq,
        event: row.payload,
      }),
    );
  }

  async getTaskEvents(taskId: string): Promise<EventEnvelope[]> {
    const rows = await this.db
      .select()
      .from(eventsTable)
      .where(eq(eventsTable.taskId, taskId))
      .orderBy(asc(eventsTable.seq));

    return rows.map((row) =>
      parseEventEnvelope({
        id: row.id,
        ts: row.ts,
        seq: row.seq,
        event: row.payload,
      }),
    );
  }

  async createTask(input: CreateTaskInput): Promise<TaskRecord> {
    const [inserted] = await this.db
      .insert(tasksTable)
      .values({
        id: input.id,
        userId: input.userId ?? "user-demo",
        title: input.title,
        description: input.description,
        status: "todo",
        priority: input.priority,
        assigneeId: input.assigneeId ?? null,
        tokenBudget: input.tokenBudget,
      })
      .returning();

    if (!inserted) {
      throw new Error("Failed to insert task");
    }
    return this.toTaskRecord(inserted);
  }

  async listTasks(userId?: string): Promise<TaskRecord[]> {
    const rows = userId
      ? await this.db
          .select()
          .from(tasksTable)
          .where(eq(tasksTable.userId, userId))
          .orderBy(desc(tasksTable.createdAt))
      : await this.db.select().from(tasksTable).orderBy(desc(tasksTable.createdAt));
    return rows.map((row) => this.toTaskRecord(row));
  }

  async getTask(taskId: string): Promise<TaskRecord | null> {
    const [row] = await this.db.select().from(tasksTable).where(eq(tasksTable.id, taskId)).limit(1);
    return row ? this.toTaskRecord(row) : null;
  }

  async updateTask(
    taskId: string,
    patch: Partial<Pick<TaskRecord, "status" | "assigneeId" | "tokensUsed" | "tokenBudget" | "costUsd">>,
  ): Promise<TaskRecord | null> {
    const [updated] = await this.db
      .update(tasksTable)
      .set({
        ...patch,
        updatedAt: new Date(),
      })
      .where(eq(tasksTable.id, taskId))
      .returning();

    return updated ? this.toTaskRecord(updated) : null;
  }

  async deleteTask(taskId: string): Promise<boolean> {
    await this.db.delete(eventsTable).where(eq(eventsTable.taskId, taskId));
    const deleted = await this.db
      .delete(tasksTable)
      .where(eq(tasksTable.id, taskId))
      .returning({ id: tasksTable.id });
    return deleted.length > 0;
  }

  private toTaskRecord(row: typeof tasksTable.$inferSelect): TaskRecord {
    return {
      id: row.id,
      userId: row.userId,
      title: row.title,
      description: row.description,
      status: row.status as TaskRecord["status"],
      priority: row.priority === "important" ? "important" : "normal",
      assigneeId: row.assigneeId,
      tokenBudget: row.tokenBudget,
      tokensUsed: row.tokensUsed,
      costUsd: row.costUsd,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}
