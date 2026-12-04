import { GoogleGenAI, type Content, type FunctionCall } from "@google/genai";
import type { AgentRole } from "@agent-office/protocol";
import type { OfficeStore } from "../db/eventStore.js";
import {
  needsToolApproval,
  requestApprovalDecision,
  requestToolApproval,
} from "../tools/approvalGate.js";
import { executeSandboxedTool, TOOL_DECLARATIONS, type ToolName } from "../tools/registry.js";
import { BudgetExceededError, type TaskBudgetTracker } from "./budget.js";
import type { ModelResolver } from "./modelResolver.js";
import { AGENT_ROLES } from "./roles.js";

export interface RunAgentTurnParams {
  taskId: string;
  role: AgentRole;
  prompt: string;
  apiKey: string;
  model: string;
  modelResolver?: ModelResolver;
  workspaceRoot: string;
  store: OfficeStore;
  budget: TaskBudgetTracker;
  maxSteps?: number;
}

async function assertOrExtendBudget(
  taskId: string,
  agentId: string,
  store: OfficeStore,
  budget: TaskBudgetTracker,
): Promise<void> {
  try {
    budget.assertActive();
  } catch (error) {
    if (error instanceof BudgetExceededError) {
      await promptAndExtendBudget(taskId, agentId, store, budget);
      return;
    }
    throw error;
  }
}

async function promptAndExtendBudget(
  taskId: string,
  agentId: string,
  store: OfficeStore,
  budget: TaskBudgetTracker,
): Promise<void> {
  budget.pauseTimeout();
  await store.appendEvent(taskId, { type: "agent.state", agentId, state: "thinking" });
  const snapshot = budget.getSnapshot();
  const currentLimit = budget.getBudgetLimit();

  const decision = await requestApprovalDecision({
    taskId,
    agentId,
    tool: "token_budget",
    summary: `Đã dùng ${snapshot.tokensUsed.toLocaleString("en-US")}/${currentLimit.toLocaleString("en-US")} tokens. Cấp thêm token để tiếp tục?`,
    store,
    timeoutMs: 300_000,
  });

  if (!decision.approved) {
    throw new BudgetExceededError(snapshot.tokensUsed, currentLimit);
  }

  const newLimit = budget.extendBudget(decision.extraTokens ?? 20_000);
  const taskRecord = await store.updateTask(taskId, { tokenBudget: newLimit });
  if (taskRecord) {
    await store.appendEvent(taskId, {
      type: "task.update",
      taskId,
      title: taskRecord.title,
      status: taskRecord.status,
      priority: taskRecord.priority,
      assigneeId: taskRecord.assigneeId ?? agentId,
      tokensUsed: snapshot.tokensUsed,
      tokenBudget: newLimit,
    });
  }
  budget.resumeTimeout();
}

async function sleepWithAbort(ms: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted) return;
  await new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        resolve();
      },
      { once: true },
    );
  });
}

function isTransientGeminiError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  return (
    msg.includes("503") ||
    msg.includes("429") ||
    msg.includes("UNAVAILABLE") ||
    msg.includes("high demand") ||
    msg.includes("RESOURCE_EXHAUSTED")
  );
}

async function generateContentWithRetry(
  ai: GoogleGenAI,
  params: Parameters<GoogleGenAI["models"]["generateContent"]>[0],
  signal: AbortSignal,
) {
  const delays = [1500, 3000, 6000];
  for (let attempt = 0; attempt <= delays.length; attempt += 1) {
    try {
      return await ai.models.generateContent(params);
    } catch (error) {
      const delay = delays[attempt];
      if (delay === undefined || signal.aborted || !isTransientGeminiError(error)) {
        throw error;
      }
      await sleepWithAbort(delay, signal);
    }
  }
  return ai.models.generateContent(params);
}

const PER_MODEL_TIMEOUT_MS = 20_000;

async function callWithTimeout<T>(promise: Promise<T>, timeoutMs: number, signal: AbortSignal): Promise<T> {
  if (signal.aborted) {
    throw new Error("Task aborted");
  }
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(new Error("Task aborted"));
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      reject(new Error(`Model request timed out (${String(timeoutMs)}ms)`));
    }, timeoutMs);
    signal.addEventListener("abort", onAbort, { once: true });

    promise.then(
      (value) => {
        clearTimeout(timer);
        signal.removeEventListener("abort", onAbort);
        resolve(value);
      },
      (err: unknown) => {
        clearTimeout(timer);
        signal.removeEventListener("abort", onAbort);
        reject(err instanceof Error ? err : new Error(String(err)));
      },
    );
  });
}

async function generateContentWithModelFallback(
  ai: GoogleGenAI,
  role: AgentRole,
  primaryModel: string,
  modelResolver: ModelResolver | undefined,
  buildParams: (modelName: string) => Parameters<GoogleGenAI["models"]["generateContent"]>[0],
  signal: AbortSignal,
) {
  const candidates = modelResolver
    ? modelResolver.getModelCandidatesForRole(role)
    : [primaryModel];

  let lastError: unknown = null;
  for (let i = 0; i < candidates.length; i += 1) {
    const candidateModel = candidates[i];
    if (!candidateModel) continue;
    const isLastCandidate = i === candidates.length - 1;
    try {
      const response = isLastCandidate
        ? await generateContentWithRetry(ai, buildParams(candidateModel), signal)
        : await callWithTimeout(
            ai.models.generateContent(buildParams(candidateModel)),
            PER_MODEL_TIMEOUT_MS,
            signal,
          );
      return { response, usedModel: candidateModel };
    } catch (error) {
      lastError = error;
      if (signal.aborted) throw error;
      const kind = modelResolver?.reportModelError(candidateModel, error) ?? "other";
      if (kind === "other") {
        throw error;
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Không có model khả dụng");
}

export async function runAgentTurn(params: RunAgentTurnParams): Promise<string> {
  const {
    taskId,
    role,
    prompt,
    apiKey,
    model,
    modelResolver,
    workspaceRoot,
    store,
    budget,
    maxSteps = 6,
  } = params;

  const roleDef = AGENT_ROLES[role];
  const agentId = roleDef.profile.id;
  const ai = new GoogleGenAI({ apiKey });

  await store.appendEvent(taskId, { type: "agent.moveTo", agentId, target: "desk" });
  await store.appendEvent(taskId, { type: "agent.state", agentId, state: "thinking" });

  const contents: Content[] = [{ role: "user", parts: [{ text: prompt }] }];
  const functionDeclarations = roleDef.allowedTools.map((t) => TOOL_DECLARATIONS[t]);

  let finalOutput = "";

  let activeModel = model;

  for (let step = 0; step < maxSteps; step += 1) {
    await assertOrExtendBudget(taskId, agentId, store, budget);

    const { response, usedModel } = await generateContentWithModelFallback(
      ai,
      role,
      activeModel,
      modelResolver,
      (m) => ({
        model: m,
        contents,
        config: {
          systemInstruction: roleDef.systemPrompt,
          tools: [{ functionDeclarations }],
        },
      }),
      budget.signal,
    );
    activeModel = usedModel;

    const usage = response.usageMetadata;
    let stats: { tokensUsed: number; costUsd: number };
    try {
      stats = budget.recordUsage(
        usage?.promptTokenCount ?? 0,
        usage?.candidatesTokenCount ?? 0,
        activeModel,
      );
    } catch (error) {
      if (error instanceof BudgetExceededError) {
        stats = budget.getSnapshot();
        await store.updateTask(taskId, {
          tokensUsed: stats.tokensUsed,
          costUsd: stats.costUsd,
        });
        await promptAndExtendBudget(taskId, agentId, store, budget);
      } else {
        throw error;
      }
    }
    await store.updateTask(taskId, {
      tokensUsed: stats.tokensUsed,
      costUsd: stats.costUsd,
    });

    const candidateContent = response.candidates?.[0]?.content;
    if (candidateContent) {
      contents.push(candidateContent);
    }

    const calls = response.functionCalls;
    if (!calls || calls.length === 0) {
      const text = response.text?.trim();
      if (text) {
        finalOutput = text;
        break;
      }
      // If model returned neither tool calls nor text, ask it explicitly to provide a text answer
      contents.push({
        role: "user",
        parts: [{ text: "Vui lòng tổng hợp và trả lời kết quả bằng văn bản rõ ràng." }],
      });
      continue;
    }

    await store.appendEvent(taskId, { type: "agent.state", agentId, state: "working" });
    const responseParts = await executeCalls(
      calls,
      taskId,
      agentId,
      roleDef.allowedTools,
      workspaceRoot,
      store,
      budget,
      apiKey,
      model,
    );
    contents.push({ role: "user", parts: responseParts });
    await store.appendEvent(taskId, { type: "agent.state", agentId, state: "thinking" });
  }

  if (!finalOutput) {
    await assertOrExtendBudget(taskId, agentId, store, budget);
    contents.push({
      role: "user",
      parts: [{ text: "Hãy tổng hợp ngắn gọn toàn bộ kết quả đã thu thập được cho đến lúc này." }],
    });
    const { response: summaryRes, usedModel: summaryModel } =
      await generateContentWithModelFallback(
        ai,
        role,
        activeModel,
        modelResolver,
        (m) => ({
          model: m,
          contents,
          config: { systemInstruction: roleDef.systemPrompt },
        }),
        budget.signal,
      );
    const summaryUsage = summaryRes.usageMetadata;
    if (summaryUsage) {
      try {
        const stats = budget.recordUsage(
          summaryUsage.promptTokenCount ?? 0,
          summaryUsage.candidatesTokenCount ?? 0,
          summaryModel,
        );
        await store.updateTask(taskId, { tokensUsed: stats.tokensUsed, costUsd: stats.costUsd });
      } catch {
        // Ignore budget error on final summary
      }
    }
    finalOutput = summaryRes.text?.trim() ?? "";
  }

  const fullText = (finalOutput || "Đã hoàn tất phần việc được giao.").slice(0, 2000);
  await store.appendEvent(taskId, { type: "agent.state", agentId, state: "talking" });
  await store.appendEvent(taskId, { type: "agent.say", agentId, text: fullText });
  await store.appendEvent(taskId, { type: "agent.state", agentId, state: "idle" });

  return finalOutput || fullText;
}

async function executeCalls(
  calls: readonly FunctionCall[],
  taskId: string,
  agentId: string,
  allowedTools: readonly (keyof typeof TOOL_DECLARATIONS)[],
  workspaceRoot: string,
  store: OfficeStore,
  budget: TaskBudgetTracker,
  apiKey: string,
  model: string,
) {
  const parts = [];
  const toolOptions = {
    apiKey,
    model,
    onTokenUsage: (promptTokens: number, candidateTokens: number) => {
      try {
        const stats = budget.recordUsage(promptTokens, candidateTokens);
        void store.updateTask(taskId, {
          tokensUsed: stats.tokensUsed,
          costUsd: stats.costUsd,
        });
      } catch {
        // Budget exceeded will be caught and prompted on the next assertOrExtendBudget check
      }
    },
  };

  for (const call of calls) {
    await assertOrExtendBudget(taskId, agentId, store, budget);
    const toolName = call.name ?? "unknown";
    const filePathArg =
      call.args &&
      typeof call.args === "object" &&
      "path" in call.args &&
      typeof call.args.path === "string"
        ? call.args.path.trim().replace(/^\/+/, "").replace(/^\.\//, "")
        : null;
    await store.appendEvent(taskId, {
      type: "tool.call",
      agentId,
      tool: toolName,
      status: "start",
      summary:
        toolName === "write_file" && filePathArg
          ? `Ghi tệp: ${filePathArg}`
          : `Thực thi ${toolName}`,
    });

    let result: Record<string, unknown>;
    try {
      const approvalCheck = allowedTools.includes(toolName as ToolName)
        ? needsToolApproval(toolName, call.args, workspaceRoot)
        : { required: false as const };

      if (approvalCheck.required) {
        await store.appendEvent(taskId, { type: "agent.state", agentId, state: "thinking" });
        const approved = await requestToolApproval({
          taskId,
          agentId,
          tool: toolName,
          summary: approvalCheck.summary,
          store,
        });
        if (!approved) {
          result = { error: "Người dùng đã từ chối thao tác này." };
        } else {
          await store.appendEvent(taskId, { type: "agent.state", agentId, state: "working" });
          result = await executeSandboxedTool(
            toolName,
            call.args,
            allowedTools,
            workspaceRoot,
            toolOptions,
          );
        }
      } else {
        result = await executeSandboxedTool(
          toolName,
          call.args,
          allowedTools,
          workspaceRoot,
          toolOptions,
        );
      }
    } catch (error) {
      result = { error: error instanceof Error ? error.message : String(error) };
    }

    await store.appendEvent(taskId, {
      type: "tool.call",
      agentId,
      tool: toolName,
      status: "end",
      summary:
        "error" in result
          ? `Lỗi: ${String(result.error)}`
          : toolName === "write_file" && filePathArg
            ? `Đã ghi tệp: ${filePathArg}`
            : `Hoàn tất ${toolName}`,
    });

    parts.push({
      functionResponse: {
        name: toolName,
        response: result,
      },
    });
  }
  return parts;
}
