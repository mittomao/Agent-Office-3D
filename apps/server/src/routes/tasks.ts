import { randomUUID } from "node:crypto";
import type { AgentRole } from "@agent-office/protocol";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { ModelResolver } from "../agents/modelResolver.js";
import { ALL_AGENT_PROFILES } from "../agents/roles.js";
import type { ServerConfig } from "../config.js";
import type { OfficeStore } from "../db/eventStore.js";
import type { TaskOrchestrator } from "../queue/taskQueue.js";
import {
  listSafeFilesRecursive,
  readSafeFile,
  resolveUserWorkspaceRoot,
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

const FollowUpBodySchema = z.object({
  instruction: z.string().trim().min(1).max(2000),
  extraTokens: z.number().int().min(1000).max(200_000).optional(),
});

const UpdateAgentModelBodySchema = z.object({
  model: z.string().trim().min(1).nullable(),
});

const VALID_ROLES = new Set<AgentRole>(["director", "planner", "research", "coder", "reviewer"]);

export function registerTaskRoutes(
  fastify: FastifyInstance,
  config: ServerConfig,
  store: OfficeStore,
  orchestrator: TaskOrchestrator,
  modelResolver?: ModelResolver,
): void {
  fastify.get("/agents", async () => {
    await modelResolver?.discover();
    const agents = ALL_AGENT_PROFILES.map((profile) => ({
      ...profile,
      model: modelResolver?.getActiveModelForRole(profile.role) ?? config.geminiModel,
      isAuto: !modelResolver?.getManualOverride(profile.role),
    }));
    const availableModels = modelResolver?.getAvailableModels() ?? [config.geminiModel];
    return { agents, availableModels };
  });

  fastify.patch("/agents/:id/model", async (request, reply) => {
    const paramsParsed = TaskParamsSchema.safeParse(request.params);
    if (!paramsParsed.success || !VALID_ROLES.has(paramsParsed.data.id as AgentRole)) {
      return reply.code(400).send({ error: "Nhân sự không hợp lệ" });
    }
    const bodyParsed = UpdateAgentModelBodySchema.safeParse(request.body);
    if (!bodyParsed.success) {
      return reply.code(400).send({ error: "Tên model không hợp lệ" });
    }
    const role = paramsParsed.data.id as AgentRole;
    modelResolver?.setManualOverride(role, bodyParsed.data.model);
    await modelResolver?.discover();
    return {
      ok: true,
      id: role,
      model: modelResolver?.getActiveModelForRole(role) ?? config.geminiModel,
      isAuto: bodyParsed.data.model === null,
    };
  });

  fastify.get("/tasks", async (request) => {
    const tasks = await store.listTasks(request.authUser?.id);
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
      userId: request.authUser?.id ?? "user-demo",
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
    const task = await store.getTask(parsed.data.id);
    if (!task || (request.authUser && task.userId !== request.authUser.id)) {
      return reply.code(404).send({ error: "Không tìm thấy tác vụ" });
    }
    const events = await store.getTaskEvents(parsed.data.id);
    return { events };
  });

  fastify.post("/tasks/:id/cancel", async (request, reply) => {
    const parsed = TaskParamsSchema.safeParse(request.params);
    if (!parsed.success) {
      return reply.code(400).send({ error: "ID tác vụ không hợp lệ" });
    }
    const task = await store.getTask(parsed.data.id);
    if (!task || (request.authUser && task.userId !== request.authUser.id)) {
      return reply.code(404).send({ error: "Không tìm thấy tác vụ đang chạy" });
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
    if (!task || (request.authUser && task.userId !== request.authUser.id)) {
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

  fastify.post("/tasks/:id/followup", async (request, reply) => {
    const parsed = TaskParamsSchema.safeParse(request.params);
    if (!parsed.success) {
      return reply.code(400).send({ error: "ID tác vụ không hợp lệ" });
    }

    const bodyParsed = FollowUpBodySchema.safeParse(request.body);
    if (!bodyParsed.success) {
      return reply.code(400).send({ error: "Vui lòng nhập nội dung yêu cầu chỉnh sửa" });
    }

    const task = await store.getTask(parsed.data.id);
    if (!task || (request.authUser && task.userId !== request.authUser.id)) {
      return reply.code(404).send({ error: "Không tìm thấy tác vụ" });
    }
    if (task.status !== "done") {
      return reply.code(400).send({ error: "Chỉ có thể yêu cầu chỉnh sửa tiếp trên tác vụ đã hoàn thành" });
    }

    const extraTokens = bodyParsed.data.extraTokens ?? 15_000;
    const nextBudget = Math.max(task.tokenBudget, task.tokensUsed + extraTokens);
    const updated = await store.updateTask(task.id, {
      status: "todo",
      assigneeId: "coder",
      tokenBudget: nextBudget,
    });

    await store.appendEvent(task.id, {
      type: "task.update",
      taskId: task.id,
      title: task.title,
      status: "todo",
      priority: task.priority,
      assigneeId: "coder",
      tokensUsed: task.tokensUsed,
      tokenBudget: nextBudget,
    });

    orchestrator.setFollowUp(task.id, bodyParsed.data.instruction);
    await orchestrator.enqueueTask(task.id);
    return { ok: true, task: updated };
  });

  fastify.delete("/tasks/:id", async (request, reply) => {
    const parsed = TaskParamsSchema.safeParse(request.params);
    if (!parsed.success) {
      return reply.code(400).send({ error: "ID tác vụ không hợp lệ" });
    }

    const task = await store.getTask(parsed.data.id);
    if (!task || (request.authUser && task.userId !== request.authUser.id)) {
      return reply.code(404).send({ error: "Không tìm thấy tác vụ" });
    }
    if (task.status === "running") {
      return reply.code(400).send({ error: "Không thể xóa tác vụ đang chạy" });
    }

    orchestrator.clearTaskCheckpoint(task.id);
    await store.deleteTask(task.id);
    return { ok: true };
  });

  fastify.delete("/tasks", async (request) => {
    const allTasks = await store.listTasks(request.authUser?.id);
    let deletedCount = 0;
    for (const task of allTasks) {
      if (task.status === "done" || task.status === "failed") {
        orchestrator.clearTaskCheckpoint(task.id);
        const deleted = await store.deleteTask(task.id);
        if (deleted) deletedCount += 1;
      }
    }
    return { ok: true, deletedCount };
  });

  fastify.get("/workspace/files", async (request) => {
    try {
      const userRoot = resolveUserWorkspaceRoot(config.workspaceRoot, request.authUser?.id);
      const files = await listSafeFilesRecursive(userRoot, ".");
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
      const userRoot = resolveUserWorkspaceRoot(config.workspaceRoot, request.authUser?.id);
      const content = await readSafeFile(userRoot, query.data.path);
      return { path: query.data.path, content };
    } catch (error) {
      if (error instanceof SandboxViolationError) {
        return reply.code(403).send({ error: error.message });
      }
      return reply.code(404).send({ error: "Không tìm thấy tệp trong workspace" });
    }
  });
}
