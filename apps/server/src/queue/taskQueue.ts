import { Queue, Worker, type ConnectionOptions } from "bullmq";
import { Redis } from "ioredis";
import { TaskBudgetTracker } from "../agents/budget.js";
import { runAgentTurn } from "../agents/runtime.js";
import type { ServerConfig } from "../config.js";
import type { OfficeStore } from "../db/eventStore.js";
import { MemoryStore } from "../db/memoryStore.js";

export interface TaskOrchestrator {
  enqueueTask: (taskId: string) => Promise<void>;
  cancelTask: (taskId: string) => Promise<boolean>;
  clearTaskCheckpoint: (taskId: string) => void;
  close: () => Promise<void>;
}

interface PipelineCheckpoint {
  executiveBrief?: string;
  plan?: string;
  codeResult?: string;
  reviewResult?: string;
}

const IGNORED_SAY_PREFIXES = [
  "Họp nhanh về tác vụ quan trọng:",
  "Tiếp tục thực hiện từ bước Coder",
  "Tiếp tục kiểm tra kết quả từ bước Reviewer",
  "Token budget exceeded:",
  "Đã vượt hạn mức token",
  "Task was cancelled",
];

async function reconstructCheckpointFromEvents(
  store: OfficeStore,
  taskId: string,
  priority: "normal" | "important",
): Promise<PipelineCheckpoint> {
  const events = await store.getTaskEvents(taskId);
  const checkpoint: PipelineCheckpoint = {};
  for (const env of events) {
    if (env.event.type !== "agent.say") continue;
    const { agentId, text } = env.event;
    if (IGNORED_SAY_PREFIXES.some((prefix) => text.startsWith(prefix))) continue;

    if (agentId === "director" && priority === "important" && checkpoint.executiveBrief === undefined) {
      checkpoint.executiveBrief = text;
    } else if (agentId === "planner") {
      checkpoint.plan = text;
    } else if (agentId === "coder") {
      checkpoint.codeResult = text;
    } else if (agentId === "reviewer") {
      checkpoint.reviewResult = text;
    }
  }
  return checkpoint;
}

interface TaskJobData {
  taskId: string;
}

export function createTaskOrchestrator(
  config: ServerConfig,
  store: OfficeStore,
  memoryStore?: MemoryStore,
): TaskOrchestrator {
  const activeBudgets = new Map<string, TaskBudgetTracker>();
  const taskCheckpoints = new Map<string, PipelineCheckpoint>();
  const memory = memoryStore ?? new MemoryStore(null, config.mockMode ? "" : config.geminiApiKey);

  const runPipeline = async (taskId: string): Promise<void> => {
    const task = await store.getTask(taskId);
    if (!task) return;

    const budget = new TaskBudgetTracker(task.tokenBudget, config.taskTimeoutMs, task.tokensUsed);
    activeBudgets.set(taskId, budget);
    const checkpoint =
      taskCheckpoints.get(taskId) ??
      (task.tokensUsed > 0
        ? await reconstructCheckpointFromEvents(store, taskId, task.priority)
        : {});
    taskCheckpoints.set(taskId, checkpoint);

    let currentAgent: "director" | "planner" | "coder" | "reviewer" = "planner";
    try {
      const leadAgent =
        checkpoint.reviewResult !== undefined
          ? task.priority === "important"
            ? "director"
            : "reviewer"
          : checkpoint.codeResult !== undefined
            ? "reviewer"
            : checkpoint.plan !== undefined
              ? "coder"
              : task.priority === "important"
                ? "director"
                : "planner";
      currentAgent = leadAgent;
      await store.updateTask(taskId, { status: "running", assigneeId: leadAgent });
      await store.appendEvent(taskId, {
        type: "task.update",
        taskId,
        title: task.title,
        status: "running",
        priority: task.priority,
        assigneeId: leadAgent,
        tokensUsed: task.tokensUsed,
        tokenBudget: task.tokenBudget,
      });

      if (config.mockMode || !config.geminiApiKey) {
        if (task.priority === "important") {
          for (const member of ["director", "planner", "research", "coder"] as const) {
            await store.appendEvent(taskId, {
              type: "agent.moveTo",
              agentId: member,
              target: "meeting",
            });
          }
        }
        await store.appendEvent(taskId, {
          type: "agent.state",
          agentId: leadAgent,
          state: "thinking",
        });
        await store.appendEvent(taskId, {
          type: "agent.say",
          agentId: leadAgent,
          text:
            task.priority === "important"
              ? `Giám đốc trực tiếp phê duyệt việc quan trọng: ${task.title}`
              : `Đã nhận nhiệm vụ: ${task.title}`,
        });
        if (task.priority === "important") {
          for (const member of ["director", "planner", "research", "coder"] as const) {
            await store.appendEvent(taskId, {
              type: "agent.moveTo",
              agentId: member,
              target: "desk",
            });
          }
        }
        const mockTokens = Math.min(task.tokenBudget, 1850);
        await store.updateTask(taskId, { status: "done", tokensUsed: mockTokens });
        await store.appendEvent(taskId, {
          type: "task.update",
          taskId,
          title: task.title,
          status: "done",
          priority: task.priority,
          assigneeId: leadAgent,
          tokensUsed: mockTokens,
          tokenBudget: task.tokenBudget,
        });
        return;
      }

      let executiveBrief = checkpoint.executiveBrief ?? "";
      if (task.priority === "important" && checkpoint.executiveBrief === undefined) {
        currentAgent = "director";
        // Kickoff team meeting in the glass meeting room for important tasks
        for (const member of ["director", "planner", "research", "coder"] as const) {
          await store.appendEvent(taskId, {
            type: "agent.moveTo",
            agentId: member,
            target: "meeting",
          });
        }
        await store.appendEvent(taskId, {
          type: "agent.say",
          agentId: "director",
          text: `Họp nhanh về tác vụ quan trọng: ${task.title}`,
        });

        executiveBrief = await runAgentTurn({
          taskId,
          role: "director",
          prompt: `IMPORTANT TASK: ${task.title}\nDetails: ${task.description || "None"}\nProvide executive direction and key quality criteria for Planner and the team.`,
          apiKey: config.geminiApiKey,
          model: config.geminiModel,
          workspaceRoot: config.workspaceRoot,
          store,
          budget,
        });
        checkpoint.executiveBrief = executiveBrief;

        for (const member of ["planner", "research", "coder"] as const) {
          await store.appendEvent(taskId, {
            type: "agent.moveTo",
            agentId: member,
            target: "desk",
          });
        }
      }

      let plan = checkpoint.plan;
      if (plan === undefined) {
        const relatedMemories = await memory.searchMemories(
          `${task.title} ${task.description || ""}`,
          3,
        );
        const memoryContext =
          relatedMemories.length > 0
            ? `\nRelevant past task memories:\n${relatedMemories.map((m) => `- [${m.taskId}] ${m.summary}`).join("\n")}`
            : "";

        currentAgent = "planner";
        await store.updateTask(taskId, { assigneeId: "planner" });
        plan = await runAgentTurn({
          taskId,
          role: "planner",
          prompt: `Task: ${task.title}\nDetails: ${task.description || "None"}${executiveBrief ? `\nDirector guidance:\n${executiveBrief}` : ""}${memoryContext}\nCreate a concise plan.`,
          apiKey: config.geminiApiKey,
          model: config.geminiModel,
          workspaceRoot: config.workspaceRoot,
          store,
          budget,
        });
        checkpoint.plan = plan;
      }

      let codeResult = checkpoint.codeResult;
      if (codeResult === undefined) {
        currentAgent = "coder";
        await store.updateTask(taskId, { assigneeId: "coder" });
        if (task.tokensUsed > 0) {
          await store.appendEvent(taskId, {
            type: "agent.say",
            agentId: "coder",
            text: "Tiếp tục thực hiện từ bước Coder với kế hoạch đã có.",
          });
        }
        codeResult = await runAgentTurn({
          taskId,
          role: "coder",
          prompt: `Implement this plan for task "${task.title}":\n${plan}`,
          apiKey: config.geminiApiKey,
          model: config.geminiModel,
          workspaceRoot: config.workspaceRoot,
          store,
          budget,
        });
        checkpoint.codeResult = codeResult;
      }

      let reviewResult = checkpoint.reviewResult;
      if (reviewResult === undefined) {
        currentAgent = "reviewer";
        await store.updateTask(taskId, { assigneeId: "reviewer" });
        if (task.tokensUsed > 0 && checkpoint.codeResult !== undefined) {
          await store.appendEvent(taskId, {
            type: "agent.say",
            agentId: "reviewer",
            text: "Tiếp tục kiểm tra kết quả từ bước Reviewer.",
          });
        }
        reviewResult = await runAgentTurn({
          taskId,
          role: "reviewer",
          prompt: `Review the work done for task "${task.title}":\n${codeResult}`,
          apiKey: config.geminiApiKey,
          model: config.geminiModel,
          workspaceRoot: config.workspaceRoot,
          store,
          budget,
        });
        checkpoint.reviewResult = reviewResult;
      }

      let finalOwner = "reviewer";
      if (task.priority === "important") {
        finalOwner = "director";
        currentAgent = "director";
        await store.updateTask(taskId, { assigneeId: "director" });
        await runAgentTurn({
          taskId,
          role: "director",
          prompt: `Final executive sign-off for IMPORTANT task "${task.title}".\nReviewer report:\n${reviewResult}`,
          apiKey: config.geminiApiKey,
          model: config.geminiModel,
          workspaceRoot: config.workspaceRoot,
          store,
          budget,
        });
      }

      taskCheckpoints.delete(taskId);
      const doneSnapshot = budget.getSnapshot();
      await store.updateTask(taskId, {
        status: "done",
        tokensUsed: doneSnapshot.tokensUsed,
        costUsd: doneSnapshot.costUsd,
      });
      await memory.saveMemory(
        taskId,
        finalOwner,
        `${task.title}: ${reviewResult.slice(0, 400)}`,
      );
      await store.appendEvent(taskId, {
        type: "task.update",
        taskId,
        title: task.title,
        status: "done",
        priority: task.priority,
        assigneeId: finalOwner,
        tokensUsed: doneSnapshot.tokensUsed,
        tokenBudget: task.tokenBudget,
      });
    } catch (error) {
      const failSnapshot = budget.getSnapshot();
      await store.updateTask(taskId, {
        status: "failed",
        tokensUsed: failSnapshot.tokensUsed,
        costUsd: failSnapshot.costUsd,
      });
      const failedAgent = currentAgent;
      await store.appendEvent(taskId, {
        type: "task.update",
        taskId,
        title: task.title,
        status: "failed",
        assigneeId: failedAgent,
        tokensUsed: failSnapshot.tokensUsed,
        tokenBudget: task.tokenBudget,
      });
      const errorText =
        error instanceof Error && error.message.startsWith("Token budget exceeded:")
          ? `Đã vượt hạn mức token (${failSnapshot.tokensUsed.toLocaleString("en-US")}/${task.tokenBudget.toLocaleString("en-US")}) tại bước ${failedAgent}.`
          : error instanceof Error
            ? error.message
            : "Tác vụ thất bại";
      await store.appendEvent(taskId, {
        type: "agent.say",
        agentId: failedAgent,
        text: errorText,
      });
    } finally {
      budget.dispose();
      activeBudgets.delete(taskId);
    }
  };

  if (config.mockMode) {
    return {
      enqueueTask: async (taskId) => {
        void runPipeline(taskId);
        await Promise.resolve();
      },
      cancelTask: async (taskId) => {
        const budget = activeBudgets.get(taskId);
        if (budget) {
          budget.cancel("Người dùng đã hủy tác vụ");
          return true;
        }
        const task = await store.getTask(taskId);
        if (!task || task.status === "done" || task.status === "failed") return false;
        await store.updateTask(taskId, { status: "failed" });
        await store.appendEvent(taskId, {
          type: "task.update",
          taskId,
          title: task.title,
          status: "failed",
        });
        return true;
      },
      clearTaskCheckpoint: (taskId) => {
        taskCheckpoints.delete(taskId);
      },
      close: () => Promise.resolve(),
    };
  }

  const redisClient = new Redis(config.redisUrl, { maxRetriesPerRequest: null });
  redisClient.on("error", (err: Error) => {
    console.error("[redis-queue] error:", err.message);
  });
  const connection = redisClient as unknown as ConnectionOptions;
  const queue = new Queue<TaskJobData>("office-tasks", { connection });
  const worker = new Worker<TaskJobData>(
    "office-tasks",
    async (job) => {
      await runPipeline(job.data.taskId);
    },
    { connection, concurrency: 2 },
  );

  return {
    enqueueTask: async (taskId) => {
      await queue.add("run-task", { taskId });
    },
    cancelTask: async (taskId) => {
      const budget = activeBudgets.get(taskId);
      if (budget) {
        budget.cancel("Người dùng đã hủy tác vụ");
        return true;
      }
      const task = await store.getTask(taskId);
      if (!task || task.status === "done" || task.status === "failed") return false;
      await store.updateTask(taskId, { status: "failed" });
      await store.appendEvent(taskId, {
        type: "task.update",
        taskId,
        title: task.title,
        status: "failed",
      });
      return true;
    },
    clearTaskCheckpoint: (taskId) => {
      taskCheckpoints.delete(taskId);
    },
    close: async () => {
      await worker.close();
      await queue.close();
    },
  };
}
