import { randomUUID } from "node:crypto";
import { AgentRoleSchema, type AgentRole } from "@agent-office/protocol";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { ModelResolver } from "../agents/modelResolver.js";
import { aggregateAgentMetrics } from "../agents/metricsAggregator.js";
import { ALL_AGENT_PROFILES } from "../agents/roles.js";
import type { ServerConfig } from "../config.js";
import type { OfficeStore } from "../db/eventStore.js";
import type { TaskOrchestrator } from "../queue/taskQueue.js";
import {
  deleteSafeFile,
  listSafeFileEntriesRecursive,
  readSafeFile,
  resolveUserWorkspaceRoot,
  SandboxViolationError,
  writeSafeFile,
} from "../tools/workspaceSandbox.js";
import { buildZipBuffer } from "../tools/zipBuilder.js";

const CreateTaskBodySchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).optional().default(""),
  priority: z.enum(["normal", "important"]).optional().default("normal"),
  tokenBudget: z.number().int().min(1000).max(2_000_000).optional(),
  targetAgent: AgentRoleSchema.optional(),
});

const TaskParamsSchema = z.object({
  id: z.string().min(1),
});

const RetryTaskBodySchema = z
  .object({
    extraTokens: z.number().int().min(0).max(2_000_000).optional(),
  })
  .optional();

const FollowUpBodySchema = z.object({
  instruction: z.string().trim().min(1).max(2000),
  extraTokens: z.number().int().min(0).max(2_000_000).optional(),
});

const UpdateAgentModelBodySchema = z.object({
  model: z.string().trim().min(1).nullable(),
});

const PutWorkspaceFileBodySchema = z.object({
  path: z.string().trim().min(1).max(260),
  content: z.string(),
});

const MAX_WORKSPACE_FILE_BYTES = 512_000;

const VALID_ROLES = new Set<AgentRole>([
  "director",
  "planner",
  "research",
  "coder",
  "tester",
  "reviewer",
]);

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

  fastify.get("/metrics/agents", async (request) => {
    const query = request.query as { range?: string };
    const range = query.range ?? "all";
    let sinceIso: string | undefined;
    const now = new Date();
    if (range === "today") {
      sinceIso = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
    } else if (range === "7d") {
      sinceIso = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
    }
    const rows = await store.listAgentMetrics(request.authUser?.id, sinceIso);
    return aggregateAgentMetrics(rows);
  });

  fastify.post("/tasks", async (request, reply) => {
    const parsed = CreateTaskBodySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "Dữ liệu tác vụ không hợp lệ", issues: parsed.error.issues });
    }

    const taskId = `task-${randomUUID().slice(0, 8)}`;
    const directAgent = parsed.data.targetAgent;
    const task = await store.createTask({
      id: taskId,
      userId: request.authUser?.id ?? "user-demo",
      title: parsed.data.title,
      description: parsed.data.description,
      priority: parsed.data.priority,
      tokenBudget: parsed.data.tokenBudget ?? config.maxTokensPerTask,
      ...(directAgent ? { assigneeId: directAgent } : {}),
    });

    await store.appendEvent(taskId, {
      type: "task.update",
      taskId,
      title: task.title,
      status: "todo",
      priority: task.priority,
      ...(directAgent ? { assigneeId: directAgent } : {}),
    });

    if (directAgent) {
      orchestrator.setDirectAgent(taskId, directAgent);
    }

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
    const userId = request.authUser?.id ?? "user-demo";
    const merged = new Map<string, { path: string; sizeBytes: number; updatedAt: string }>();

    try {
      const dbFiles = await store.listWorkspaceFiles(userId);
      for (const f of dbFiles) {
        merged.set(f.path, { path: f.path, sizeBytes: f.sizeBytes, updatedAt: f.updatedAt });
      }
    } catch {
      // Ignore transient DB errors
    }

    try {
      const userRoot = resolveUserWorkspaceRoot(config.workspaceRoot, userId);
      const diskItems = await listSafeFileEntriesRecursive(userRoot, ".");
      for (const item of diskItems) {
        merged.set(item.path, item);
      }
    } catch {
      // Ignore missing disk root on fresh ephemeral container
    }

    const items = Array.from(merged.values()).sort((a, b) => a.path.localeCompare(b.path));
    return { files: items.map((i) => i.path), items };
  });

  fastify.get("/workspace/file", async (request, reply) => {
    const query = z.object({ path: z.string().min(1) }).safeParse(request.query);
    if (!query.success) {
      return reply.code(400).send({ error: "Thiếu đường dẫn tệp" });
    }
    const userId = request.authUser?.id ?? "user-demo";
    try {
      const userRoot = resolveUserWorkspaceRoot(config.workspaceRoot, userId);
      const content = await readSafeFile(userRoot, query.data.path);
      return { path: query.data.path, content };
    } catch (error) {
      if (error instanceof SandboxViolationError) {
        return reply.code(403).send({ error: error.message });
      }
      const dbFile = await store.getWorkspaceFile(userId, query.data.path);
      if (dbFile) {
        return { path: dbFile.path, content: dbFile.content };
      }
      return reply.code(404).send({ error: "Không tìm thấy tệp trong workspace" });
    }
  });

  fastify.put("/workspace/file", async (request, reply) => {
    const parsed = PutWorkspaceFileBodySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "Đường dẫn hoặc nội dung tệp không hợp lệ" });
    }
    const cleanPath = parsed.data.path.replace(/^\/+/, "").replace(/^\.\//, "");
    const sizeBytes = Buffer.byteLength(parsed.data.content, "utf8");
    if (sizeBytes > MAX_WORKSPACE_FILE_BYTES) {
      return reply.code(413).send({ error: "Tệp vượt quá giới hạn 500 KB" });
    }

    const userId = request.authUser?.id ?? "user-demo";
    try {
      const userRoot = resolveUserWorkspaceRoot(config.workspaceRoot, userId);
      await writeSafeFile(userRoot, cleanPath, parsed.data.content);
      const record = await store.upsertWorkspaceFile({
        userId,
        path: cleanPath,
        content: parsed.data.content,
      });
      return {
        ok: true,
        path: record.path,
        sizeBytes: record.sizeBytes,
        updatedAt: record.updatedAt,
      };
    } catch (error) {
      if (error instanceof SandboxViolationError) {
        return reply.code(403).send({ error: error.message });
      }
      return reply.code(500).send({ error: "Không thể lưu tệp vào workspace" });
    }
  });

  fastify.delete("/workspace/file", async (request, reply) => {
    const query = z.object({ path: z.string().min(1) }).safeParse(request.query);
    if (!query.success) {
      return reply.code(400).send({ error: "Thiếu đường dẫn tệp" });
    }
    const userId = request.authUser?.id ?? "user-demo";
    try {
      const userRoot = resolveUserWorkspaceRoot(config.workspaceRoot, userId);
      const deletedDisk = await deleteSafeFile(userRoot, query.data.path);
      const deletedDb = await store.deleteWorkspaceFile(userId, query.data.path);
      if (!deletedDisk && !deletedDb) {
        return await reply.code(404).send({ error: "Không tìm thấy tệp cần xóa" });
      }
      return { ok: true, path: query.data.path };
    } catch (error) {
      if (error instanceof SandboxViolationError) {
        return reply.code(403).send({ error: error.message });
      }
      return reply.code(500).send({ error: "Không thể xóa tệp" });
    }
  });

  fastify.get("/workspace/download", async (request, reply) => {
    const query = z
      .object({
        paths: z.string().optional(),
        name: z.string().optional(),
      })
      .safeParse(request.query);

    const userId = request.authUser?.id ?? "user-demo";
    const userRoot = resolveUserWorkspaceRoot(config.workspaceRoot, userId);

    let requestedPaths: string[];
    if (query.success && query.data.paths) {
      requestedPaths = query.data.paths
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean);
    } else {
      const pathSet = new Set<string>();
      const dbFiles = await store.listWorkspaceFiles(userId).catch(() => []);
      for (const f of dbFiles) pathSet.add(f.path);
      const diskItems = await listSafeFileEntriesRecursive(userRoot, ".").catch(() => []);
      for (const item of diskItems) pathSet.add(item.path);
      requestedPaths = Array.from(pathSet).sort();
    }

    const entries: { path: string; content: string }[] = [];
    for (const filePath of requestedPaths) {
      try {
        const content = await readSafeFile(userRoot, filePath);
        entries.push({ path: filePath, content });
      } catch (error) {
        if (error instanceof SandboxViolationError) {
          return reply.code(403).send({ error: error.message });
        }
        const dbFile = await store.getWorkspaceFile(userId, filePath);
        if (dbFile) {
          entries.push({ path: dbFile.path, content: dbFile.content });
        }
      }
    }

    if (entries.length === 0) {
      return reply.code(404).send({ error: "Không có tệp nào để tải xuống" });
    }

    const safeName = (query.success && query.data.name ? query.data.name : "workspace-files")
      .replace(/[^a-zA-Z0-9._-]/g, "-")
      .replace(/-+/g, "-");
    const filename = safeName.endsWith(".zip") ? safeName : `${safeName}.zip`;
    const zipBuffer = buildZipBuffer(entries);

    return reply
      .header("Content-Type", "application/zip")
      .header("Content-Disposition", `attachment; filename="${filename}"`)
      .send(zipBuffer);
  });
}
