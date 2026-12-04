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
import { AGENT_ROLES } from "./roles.js";

export interface RunAgentTurnParams {
  taskId: string;
  role: AgentRole;
  prompt: string;
  apiKey: string;
  model: string;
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

export async function runAgentTurn(params: RunAgentTurnParams): Promise<string> {
  const {
    taskId,
    role,
    prompt,
    apiKey,
    model,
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

  for (let step = 0; step < maxSteps; step += 1) {
    await assertOrExtendBudget(taskId, agentId, store, budget);

    const response = await ai.models.generateContent({
      model,
      contents,
      config: {
        systemInstruction: roleDef.systemPrompt,
        tools: [{ functionDeclarations }],
      },
    });

    const usage = response.usageMetadata;
    let stats: { tokensUsed: number; costUsd: number };
    try {
      stats = budget.recordUsage(usage?.promptTokenCount ?? 0, usage?.candidatesTokenCount ?? 0);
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
      finalOutput = response.text?.trim() ?? "Đã hoàn tất xử lý.";
      break;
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
    );
    contents.push({ role: "user", parts: responseParts });
    await store.appendEvent(taskId, { type: "agent.state", agentId, state: "thinking" });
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
) {
  const parts = [];
  for (const call of calls) {
    await assertOrExtendBudget(taskId, agentId, store, budget);
    const toolName = call.name ?? "unknown";
    await store.appendEvent(taskId, {
      type: "tool.call",
      agentId,
      tool: toolName,
      status: "start",
      summary: `Thực thi ${toolName}`,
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
          result = await executeSandboxedTool(toolName, call.args, allowedTools, workspaceRoot);
        }
      } else {
        result = await executeSandboxedTool(toolName, call.args, allowedTools, workspaceRoot);
      }
    } catch (error) {
      result = { error: error instanceof Error ? error.message : String(error) };
    }

    await store.appendEvent(taskId, {
      type: "tool.call",
      agentId,
      tool: toolName,
      status: "end",
      summary: "error" in result ? `Lỗi: ${String(result.error)}` : `Hoàn tất ${toolName}`,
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
