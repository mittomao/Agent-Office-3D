import { randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { ALL_AGENT_PROFILES } from "../agents/roles.js";
import type { ServerConfig } from "../config.js";
import type { OfficeStore } from "../db/eventStore.js";
import type { TaskOrchestrator } from "../queue/taskQueue.js";
import {
  listSafeFiles,
  readSafeFile,
  SandboxViolationError,
} from "../tools/workspaceSandbox.js";

const CreateTaskBodySchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).optional().default(""),
  priority: z.enum(["normal", "important"]).optional().default("normal"),
  tokenBudget: z.number().int().min(1000).max(200000).optional(),
});

const TaskParamsSchema = z.object({
  id: z.string().min(1),
});

const RetryTaskBodySchema = z
  .object({
    extraTokens: z.number().int().min(1000).max(200_000).optional(),
  })
  .optional();

export function registerTaskRoutes(
  fastify: FastifyInstance,
  config: ServerConfig,
  store: OfficeStore,
  orchestrator: TaskOrchestrator,
): void {
  fastify.get("/agents", () => {
    return { agents: ALL_AGENT_PROFILES };
  });

  fastify.get("/tasks", async () => {
    const tasks = await store.listTasks();
    return { tasks };
  });

  fastify.post("/tasks", async (request, reply) => {
    const parsed = CreateTaskBodySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "Dữ liệu tác vụ không hợp lệ", issues: parsed.error.issues });
    }

    const taskId = `task-${randomUUID().slice(0, 8)}`;
    const task = await store.createTask({
      id: taskId,
      title: parsed.data.title,
      description: parsed.data.description,
      priority: parsed.data.priority,
      tokenBudget: parsed.data.tokenBudget ?? config.maxTokensPerTask,
    });

    await store.appendEvent(taskId, {
      type: "task.update",
      taskId,
      title: task.title,
      status: "todo",
      priority: task.priority,
    });

    await orchestrator.enqueueTask(taskId);
    return reply.code(201).send({ task });
  });

  fastify.get("/tasks/:id/events", async (request, reply) => {
    const parsed = TaskParamsSchema.safeParse(request.params);
    if (!parsed.success) {
      return reply.code(400).send({ error: "ID tác vụ không hợp lệ" });
    }
    const events = await store.getTaskEvents(parsed.data.id);
    return { events };
  });

  fastify.post("/tasks/:id/cancel", async (request, reply) => {
    const parsed = TaskParamsSchema.safeParse(request.params);
    if (!parsed.success) {
      return reply.code(400).send({ error: "ID tác vụ không hợp lệ" });
    }
    const cancelled = await orchestrator.cancelTask(parsed.data.id);
    if (!cancelled) {
      return reply.code(404).send({ error: "Không tìm thấy tác vụ đang chạy" });
    }
    return { ok: true };
  });

  fastify.post("/tasks/:id/retry", async (request, reply) => {
    const parsed = TaskParamsSchema.safeParse(request.params);
    if (!parsed.success) {
      return reply.code(400).send({ error: "ID tác vụ không hợp lệ" });
    }

    const bodyParsed = RetryTaskBodySchema.safeParse(request.body);
    if (!bodyParsed.success) {
      return reply.code(400).send({ error: "Dữ liệu thử lại không hợp lệ" });
    }

    const task = await store.getTask(parsed.data.id);
    if (!task) {
      return reply.code(404).send({ error: "Không tìm thấy tác vụ" });
    }
    if (task.status !== "failed") {
      return reply.code(400).send({ error: "Chỉ có thể thử lại tác vụ đã thất bại" });
    }

    const extraTokens = bodyParsed.data?.extraTokens;
    const nextBudget = extraTokens
      ? Math.max(task.tokenBudget, task.tokensUsed) + extraTokens
      : task.tokenBudget;
    const updated = await store.updateTask(task.id, {
      status: "todo",
      tokenBudget: nextBudget,
    });

    await store.appendEvent(task.id, {
      type: "task.update",
      taskId: task.id,
      title: task.title,
      status: "todo",
      priority: task.priority,
      assigneeId: task.assigneeId ?? undefined,
      tokensUsed: task.tokensUsed,
      tokenBudget: nextBudget,
    });

    await orchestrator.enqueueTask(task.id);
    return { ok: true, task: updated };
  });

  fastify.delete("/tasks/:id", async (request, reply) => {
    const parsed = TaskParamsSchema.safeParse(request.params);
    if (!parsed.success) {
      return reply.code(400).send({ error: "ID tác vụ không hợp lệ" });
    }

    const task = await store.getTask(parsed.data.id);
    if (!task) {
      return reply.code(404).send({ error: "Không tìm thấy tác vụ" });
    }
    if (task.status === "running") {
      return reply.code(400).send({ error: "Không thể xóa tác vụ đang chạy" });
    }

    orchestrator.clearTaskCheckpoint(task.id);
    await store.deleteTask(task.id);
    return { ok: true };
  });

  fastify.get("/workspace/files", async () => {
    try {
      const files = await listSafeFiles(config.workspaceRoot, ".");
      return { files };
    } catch {
      return { files: [] };
    }
  });

  fastify.get("/workspace/file", async (request, reply) => {
    const query = z.object({ path: z.string().min(1) }).safeParse(request.query);
    if (!query.success) {
      return reply.code(400).send({ error: "Thiếu đường dẫn tệp" });
    }
    try {
      const content = await readSafeFile(config.workspaceRoot, query.data.path);
      return { path: query.data.path, content };
    } catch (error) {
      if (error instanceof SandboxViolationError) {
        return reply.code(403).send({ error: error.message });
      }
      return reply.code(404).send({ error: "Không tìm thấy tệp trong workspace" });
    }
  });
}
