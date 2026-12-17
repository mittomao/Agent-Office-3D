import { randomUUID } from "node:crypto";
import { parseEventEnvelope, type EventEnvelope, type OfficeEvent } from "@agent-office/protocol";
import { and, asc, desc, eq, gt, gte } from "drizzle-orm";
import type { AppDatabase } from "./client.js";
import { agentMetricsTable, eventsTable, tasksTable, workspaceFilesTable } from "./schema.js";

export type EventPublisher = (envelope: EventEnvelope, ownerUserId?: string) => Promise<void> | void;

export interface WorkspaceFileRecord {
  userId: string;
  taskId: string | null;
  path: string;
  content: string;
  sizeBytes: number;
  updatedAt: string;
}

export interface UpsertWorkspaceFileInput {
  userId: string;
  taskId?: string | null;
  path: string;
  content: string;
}

export interface AgentTurnMetric {
  id: string;
  taskId: string;
  userId: string;
  agentId: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  costUsd: number;
  durationMs: number;
  steps: number;
  toolCalls: number;
  status: "ok" | "error";
  createdAt: string;
}

export type RecordAgentMetricInput = Omit<AgentTurnMetric, "id" | "createdAt">;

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
  getEventsSince: (lastSeq: number, limit?: number, userId?: string) => Promise<EventEnvelope[]>;
  getTaskEvents: (taskId: string) => Promise<EventEnvelope[]>;
  createTask: (input: CreateTaskInput) => Promise<TaskRecord>;
  listTasks: (userId?: string) => Promise<TaskRecord[]>;
  getTask: (taskId: string) => Promise<TaskRecord | null>;
  updateTask: (
    taskId: string,
    patch: Partial<Pick<TaskRecord, "status" | "assigneeId" | "tokensUsed" | "tokenBudget" | "costUsd">>,
  ) => Promise<TaskRecord | null>;
  deleteTask: (taskId: string) => Promise<boolean>;
  recordAgentMetric: (input: RecordAgentMetricInput) => Promise<AgentTurnMetric>;
  listAgentMetrics: (userId?: string, sinceIso?: string) => Promise<AgentTurnMetric[]>;
  upsertWorkspaceFile: (input: UpsertWorkspaceFileInput) => Promise<WorkspaceFileRecord>;
  listWorkspaceFiles: (userId: string) => Promise<WorkspaceFileRecord[]>;
  getWorkspaceFile: (userId: string, filePath: string) => Promise<WorkspaceFileRecord | null>;
  deleteWorkspaceFile: (userId: string, filePath: string) => Promise<boolean>;
}

export class InMemoryOfficeStore implements OfficeStore {
  private seq = 0;
  private readonly events: { taskId: string; envelope: EventEnvelope }[] = [];
  private readonly tasks = new Map<string, TaskRecord>();
  private readonly metrics: AgentTurnMetric[] = [];
  private readonly workspaceFiles = new Map<string, WorkspaceFileRecord>();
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
    const ownerUserId = this.tasks.get(taskId)?.userId;
    await this.onPublish?.(envelope, ownerUserId);
    return envelope;
  }

  getEventsSince(lastSeq: number, limit = 500, userId?: string): Promise<EventEnvelope[]> {
    return Promise.resolve(
      this.events
        .filter((item) => {
          if (item.envelope.seq <= lastSeq) return false;
          if (!userId) return true;
          const owner = this.tasks.get(item.taskId)?.userId;
          return !owner || owner === userId;
        })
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

  recordAgentMetric(input: RecordAgentMetricInput): Promise<AgentTurnMetric> {
    const record: AgentTurnMetric = {
      id: randomUUID(),
      ...input,
      createdAt: new Date().toISOString(),
    };
    this.metrics.push(record);
    return Promise.resolve(record);
  }

  listAgentMetrics(userId?: string, sinceIso?: string): Promise<AgentTurnMetric[]> {
    const sinceTs = sinceIso ? Date.parse(sinceIso) : Number.NaN;
    const filtered = this.metrics.filter((m) => {
      if (userId && m.userId !== userId) return false;
      if (!Number.isNaN(sinceTs) && Date.parse(m.createdAt) < sinceTs) return false;
      return true;
    });
    return Promise.resolve(filtered);
  }

  upsertWorkspaceFile(input: UpsertWorkspaceFileInput): Promise<WorkspaceFileRecord> {
    const cleanPath = input.path.trim().replace(/^\/+/, "").replace(/^\.\//, "");
    const key = `${input.userId}::${cleanPath}`;
    const record: WorkspaceFileRecord = {
      userId: input.userId,
      taskId: input.taskId ?? null,
      path: cleanPath,
      content: input.content,
      sizeBytes: Buffer.byteLength(input.content, "utf8"),
      updatedAt: new Date().toISOString(),
    };
    this.workspaceFiles.set(key, record);
    return Promise.resolve(record);
  }

  listWorkspaceFiles(userId: string): Promise<WorkspaceFileRecord[]> {
    const list = [...this.workspaceFiles.values()]
      .filter((f) => f.userId === userId)
      .sort((a, b) => a.path.localeCompare(b.path));
    return Promise.resolve(list);
  }

  getWorkspaceFile(userId: string, filePath: string): Promise<WorkspaceFileRecord | null> {
    const cleanPath = filePath.trim().replace(/^\/+/, "").replace(/^\.\//, "");
    return Promise.resolve(this.workspaceFiles.get(`${userId}::${cleanPath}`) ?? null);
  }

  deleteWorkspaceFile(userId: string, filePath: string): Promise<boolean> {
    const cleanPath = filePath.trim().replace(/^\/+/, "").replace(/^\.\//, "");
    return Promise.resolve(this.workspaceFiles.delete(`${userId}::${cleanPath}`));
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
    const ownerRow = await this.db
      .select({ userId: tasksTable.userId })
      .from(tasksTable)
      .where(eq(tasksTable.id, taskId))
      .limit(1);
    await this.onPublish?.(envelope, ownerRow[0]?.userId);
    return envelope;
  }

  async getEventsSince(lastSeq: number, limit = 500, userId?: string): Promise<EventEnvelope[]> {
    if (userId) {
      const rows = await this.db
        .select({
          id: eventsTable.id,
          ts: eventsTable.ts,
          seq: eventsTable.seq,
          payload: eventsTable.payload,
        })
        .from(eventsTable)
        .innerJoin(tasksTable, eq(eventsTable.taskId, tasksTable.id))
        .where(and(gt(eventsTable.seq, lastSeq), eq(tasksTable.userId, userId)))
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

  async recordAgentMetric(input: RecordAgentMetricInput): Promise<AgentTurnMetric> {
    const id = randomUUID();
    const [inserted] = await this.db
      .insert(agentMetricsTable)
      .values({
        id,
        taskId: input.taskId,
        userId: input.userId,
        agentId: input.agentId,
        model: input.model,
        inputTokens: input.inputTokens,
        outputTokens: input.outputTokens,
        totalTokens: input.totalTokens,
        costUsd: input.costUsd,
        durationMs: input.durationMs,
        steps: input.steps,
        toolCalls: input.toolCalls,
        status: input.status,
      })
      .returning();

    if (!inserted) {
      throw new Error("Failed to insert agent metric");
    }
    return this.toMetricRecord(inserted);
  }

  async listAgentMetrics(userId?: string, sinceIso?: string): Promise<AgentTurnMetric[]> {
    const conditions = [];
    if (userId) conditions.push(eq(agentMetricsTable.userId, userId));
    if (sinceIso) {
      const sinceDate = new Date(sinceIso);
      if (!Number.isNaN(sinceDate.getTime())) {
        conditions.push(gte(agentMetricsTable.createdAt, sinceDate));
      }
    }

    const rows =
      conditions.length === 0
        ? await this.db.select().from(agentMetricsTable).orderBy(desc(agentMetricsTable.createdAt))
        : conditions.length === 1 && conditions[0]
          ? await this.db
              .select()
              .from(agentMetricsTable)
              .where(conditions[0])
              .orderBy(desc(agentMetricsTable.createdAt))
          : await this.db
              .select()
              .from(agentMetricsTable)
              .where(and(...conditions))
              .orderBy(desc(agentMetricsTable.createdAt));

    return rows.map((row) => this.toMetricRecord(row));
  }

  private toMetricRecord(row: typeof agentMetricsTable.$inferSelect): AgentTurnMetric {
    return {
      id: row.id,
      taskId: row.taskId,
      userId: row.userId,
      agentId: row.agentId,
      model: row.model,
      inputTokens: row.inputTokens,
      outputTokens: row.outputTokens,
      totalTokens: row.totalTokens,
      costUsd: row.costUsd,
      durationMs: row.durationMs,
      steps: row.steps,
      toolCalls: row.toolCalls,
      status: row.status === "error" ? "error" : "ok",
      createdAt: row.createdAt.toISOString(),
    };
  }

  async upsertWorkspaceFile(input: UpsertWorkspaceFileInput): Promise<WorkspaceFileRecord> {
    const cleanPath = input.path.trim().replace(/^\/+/, "").replace(/^\.\//, "");
    const sizeBytes = Buffer.byteLength(input.content, "utf8");
    const now = new Date();
    const [row] = await this.db
      .insert(workspaceFilesTable)
      .values({
        id: randomUUID(),
        userId: input.userId,
        taskId: input.taskId ?? null,
        path: cleanPath,
        content: input.content,
        sizeBytes,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [workspaceFilesTable.userId, workspaceFilesTable.path],
        set: {
          taskId: input.taskId ?? null,
          content: input.content,
          sizeBytes,
          updatedAt: now,
        },
      })
      .returning();

    if (!row) {
      throw new Error("Failed to upsert workspace file");
    }
    return this.toWorkspaceFileRecord(row);
  }

  async listWorkspaceFiles(userId: string): Promise<WorkspaceFileRecord[]> {
    const rows = await this.db
      .select()
      .from(workspaceFilesTable)
      .where(eq(workspaceFilesTable.userId, userId))
      .orderBy(asc(workspaceFilesTable.path));
    return rows.map((row) => this.toWorkspaceFileRecord(row));
  }

  async getWorkspaceFile(userId: string, filePath: string): Promise<WorkspaceFileRecord | null> {
    const cleanPath = filePath.trim().replace(/^\/+/, "").replace(/^\.\//, "");
    const [row] = await this.db
      .select()
      .from(workspaceFilesTable)
      .where(
        and(eq(workspaceFilesTable.userId, userId), eq(workspaceFilesTable.path, cleanPath)),
      )
      .limit(1);
    return row ? this.toWorkspaceFileRecord(row) : null;
  }

  async deleteWorkspaceFile(userId: string, filePath: string): Promise<boolean> {
    const cleanPath = filePath.trim().replace(/^\/+/, "").replace(/^\.\//, "");
    const deleted = await this.db
      .delete(workspaceFilesTable)
      .where(
        and(eq(workspaceFilesTable.userId, userId), eq(workspaceFilesTable.path, cleanPath)),
      )
      .returning({ id: workspaceFilesTable.id });
    return deleted.length > 0;
  }

  private toWorkspaceFileRecord(
    row: typeof workspaceFilesTable.$inferSelect,
  ): WorkspaceFileRecord {
    return {
      userId: row.userId,
      taskId: row.taskId,
      path: row.path,
      content: row.content,
      sizeBytes: row.sizeBytes,
      updatedAt: row.updatedAt.toISOString(),
    };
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
