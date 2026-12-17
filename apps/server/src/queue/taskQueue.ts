import fs from "node:fs";
import type { AgentRole } from "@agent-office/protocol";
import { Queue, Worker, type ConnectionOptions } from "bullmq";
import { Redis } from "ioredis";
import { TaskBudgetTracker } from "../agents/budget.js";
import type { ModelResolver } from "../agents/modelResolver.js";
import { runAgentTurn } from "../agents/runtime.js";
import type { ServerConfig } from "../config.js";
import type { OfficeStore } from "../db/eventStore.js";
import { MemoryStore } from "../db/memoryStore.js";
import {
  hasExplicitPathOverride,
  listSafeFileEntriesRecursive,
  resolveSafePath,
  resolveUserWorkspaceRoot,
  sanitizeTaskFolderName,
  writeSafeFile,
} from "../tools/workspaceSandbox.js";

export interface TaskOrchestrator {
  enqueueTask: (taskId: string) => Promise<void>;
  cancelTask: (taskId: string) => Promise<boolean>;
  setFollowUp: (taskId: string, instruction: string) => void;
  setDirectAgent: (taskId: string, role: AgentRole) => void;
  clearTaskCheckpoint: (taskId: string) => void;
  close: () => Promise<void>;
}

export interface TaskRoute {
  needResearch: boolean;
  needCoder: boolean;
  needReviewer: boolean;
  needTester: boolean;
}

interface PipelineCheckpoint {
  directAgent?: AgentRole;
  executiveBrief?: string;
  plan?: string;
  route?: TaskRoute;
  researchResult?: string;
  codeResult?: string;
  reviewResult?: string;
  testResult?: string;
}

export function compactContext(text: string, maxChars: number): string {
  const trimmed = text.trim();
  if (trimmed.length <= maxChars) return trimmed;
  const sliced = trimmed.slice(0, maxChars);
  const lastNewline = sliced.lastIndexOf("\n");
  const cut = lastNewline > maxChars * 0.7 ? sliced.slice(0, lastNewline) : sliced;
  return `${cut.trimEnd()}\n...[Đã rút gọn ngữ cảnh bàn giao]`;
}

const SEARCH_KEYWORDS_RE =
  /\b(search|research|lookup|find|investigate|compare|trend|trends|news|price|prices)\b|tìm kiếm|tìm hiểu|tra cứu|nghiên cứu|tổng hợp|so sánh|giá vàng|tin tức|mới nhất|xu hướng/i;

const WEB_UI_KEYWORDS_RE =
  /\b(web|website|html|css|landing\s*page|ui|ux|dashboard|frontend|webpage|form|modal)\b|trang web|website|giao diện|landing page/i;

export function resolveRoute(title: string, description: string, planText: string): TaskRoute {
  const hasSearchKeyword = SEARCH_KEYWORDS_RE.test(`${title} ${description}`);
  const hasWebUiKeyword = WEB_UI_KEYWORDS_RE.test(`${title} ${description}`);
  const routeMatch = /\[ROUTE:\s*([^\]]+)\]/i.exec(planText);
  const tag = routeMatch?.[1] ?? "";

  const parseFlag = (key: string): boolean | undefined => {
    const match = new RegExp(`${key}\\s*=\\s*(true|false)`, "i").exec(tag);
    if (!match?.[1]) return undefined;
    return match[1].toLowerCase() === "true";
  };

  const needResearch = parseFlag("research") ?? hasSearchKeyword;
  const needCoder = parseFlag("coder") ?? true;
  const needReviewer = parseFlag("reviewer") ?? true;
  const needTester = parseFlag("tester") ?? hasWebUiKeyword;

  return {
    needResearch: needResearch || hasSearchKeyword,
    needCoder,
    needReviewer,
    needTester,
  };
}

const IGNORED_SAY_PREFIXES = [
  "Họp nhanh về tác vụ quan trọng:",
  "Tiếp tục thực hiện từ bước Research",
  "Tiếp tục thực hiện từ bước Coder",
  "Tiếp tục kiểm tra kết quả từ bước Reviewer",
  "Tiếp tục kiểm thử trên trình duyệt từ bước Tester",
  "Token budget exceeded:",
  "Đã vượt hạn mức token",
  "Task was cancelled",
  "Lỗi thực thi:",
  '{"error":',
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
    } else if (agentId === "research") {
      checkpoint.researchResult = text;
    } else if (agentId === "coder") {
      checkpoint.codeResult = text;
    } else if (agentId === "reviewer") {
      checkpoint.reviewResult = text;
    } else if (agentId === "tester") {
      checkpoint.testResult = text;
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
  modelResolver?: ModelResolver,
): TaskOrchestrator {
  const activeBudgets = new Map<string, TaskBudgetTracker>();
  const taskCheckpoints = new Map<string, PipelineCheckpoint>();
  const pendingFollowUps = new Map<string, string>();
  const pendingDirectAgents = new Map<string, AgentRole>();
  const memory = memoryStore ?? new MemoryStore(null, config.mockMode ? "" : config.geminiApiKey);

  const runPipeline = async (taskId: string): Promise<void> => {
    const task = await store.getTask(taskId);
    if (!task) return;

    const budget = new TaskBudgetTracker(task.tokenBudget, config.taskTimeoutMs, task.tokensUsed);
    activeBudgets.set(taskId, budget);
    const followUpInstruction = pendingFollowUps.get(taskId);
    if (followUpInstruction) {
      pendingFollowUps.delete(taskId);
    }
    const checkpoint =
      taskCheckpoints.get(taskId) ??
      (task.tokensUsed > 0 || followUpInstruction
        ? await reconstructCheckpointFromEvents(store, taskId, task.priority)
        : {});
    const directAgent = pendingDirectAgents.get(taskId) ?? checkpoint.directAgent;
    if (directAgent) {
      checkpoint.directAgent = directAgent;
    }
    if (followUpInstruction) {
      delete checkpoint.directAgent;
      pendingDirectAgents.delete(taskId);
      delete checkpoint.codeResult;
      delete checkpoint.reviewResult;
      delete checkpoint.testResult;
      checkpoint.route = {
        needResearch: false,
        needCoder: true,
        needReviewer: true,
        needTester: WEB_UI_KEYWORDS_RE.test(
          `${task.title} ${task.description} ${followUpInstruction}`,
        ),
      };
    }
    taskCheckpoints.set(taskId, checkpoint);

    let currentAgent: "director" | "planner" | "research" | "coder" | "reviewer" | "tester" =
      "planner";
    try {
      const route =
        checkpoint.route ??
        (checkpoint.plan !== undefined
          ? resolveRoute(task.title, task.description, checkpoint.plan)
          : undefined);

      const leadAgent = followUpInstruction
        ? "coder"
        : directAgent
          ? directAgent
          : checkpoint.testResult !== undefined
          ? task.priority === "important"
            ? "director"
            : "tester"
          : checkpoint.reviewResult !== undefined
            ? route?.needTester
              ? "tester"
              : task.priority === "important"
                ? "director"
                : "reviewer"
            : checkpoint.codeResult !== undefined
              ? "reviewer"
              : checkpoint.plan !== undefined
                ? route?.needResearch && checkpoint.researchResult === undefined
                  ? "research"
                  : "coder"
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
              ? `Manager trực tiếp phê duyệt việc quan trọng: ${task.title}`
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
        const mockTokens = Math.min(task.tokenBudget, directAgent ? 620 : 1850);
        const mockAgents: readonly { id: string; inTok: number; outTok: number; ms: number; steps: number; tools: number }[] =
          directAgent
            ? [{ id: directAgent, inTok: 360, outTok: 260, ms: 950, steps: 1, tools: 1 }]
            : task.priority === "important"
            ? [
                { id: "director", inTok: 180, outTok: 120, ms: 900, steps: 1, tools: 0 },
                { id: "planner", inTok: 260, outTok: 190, ms: 1100, steps: 1, tools: 1 },
                { id: "coder", inTok: 420, outTok: 360, ms: 1900, steps: 2, tools: 2 },
                { id: "reviewer", inTok: 210, outTok: 110, ms: 850, steps: 1, tools: 1 },
                { id: "tester", inTok: 190, outTok: 110, ms: 950, steps: 1, tools: 2 },
              ]
            : [
                { id: "planner", inTok: 280, outTok: 200, ms: 1050, steps: 1, tools: 1 },
                { id: "coder", inTok: 560, outTok: 440, ms: 1850, steps: 2, tools: 2 },
                { id: "reviewer", inTok: 240, outTok: 130, ms: 800, steps: 1, tools: 1 },
                { id: "tester", inTok: 210, outTok: 120, ms: 920, steps: 1, tools: 2 },
              ];
        for (const m of mockAgents) {
          await store.recordAgentMetric({
            taskId,
            userId: task.userId,
            agentId: m.id,
            model: "mock",
            inputTokens: m.inTok,
            outputTokens: m.outTok,
            totalTokens: m.inTok + m.outTok,
            costUsd: Number((((m.inTok / 1_000_000) * 0.15) + ((m.outTok / 1_000_000) * 0.6)).toFixed(6)),
            durationMs: m.ms,
            steps: m.steps,
            toolCalls: m.tools,
            status: "ok",
          });
        }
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

      const taskWorkspaceRoot = resolveUserWorkspaceRoot(config.workspaceRoot, task.userId);
      const defaultOutputFolder = sanitizeTaskFolderName(task.title, task.id);
      const allowCustomPath = hasExplicitPathOverride(
        `${task.description} ${followUpInstruction ?? ""}`,
      );
      const outputFolderRule = allowCustomPath
        ? `Output folder note: The user may have specified a custom path/folder; follow their explicit path. Otherwise save files inside "${defaultOutputFolder}/".`
        : `Default output folder: "${defaultOutputFolder}/". Save ALL newly created files inside "${defaultOutputFolder}/" (e.g., "${defaultOutputFolder}/index.html" or "${defaultOutputFolder}/report.md").`;
      // Hydrate persisted workspace files from DB to disk (critical after ephemeral PROD container restarts)
      try {
        const persistedFiles = await store.listWorkspaceFiles(task.userId);
        for (const pf of persistedFiles) {
          try {
            const diskPath = resolveSafePath(taskWorkspaceRoot, pf.path);
            if (!fs.existsSync(diskPath)) {
              await writeSafeFile(taskWorkspaceRoot, pf.path, pf.content);
            }
          } catch {
            // Skip invalid or blocked paths
          }
        }
      } catch {
        // Ignore transient DB hydration error
      }
      const getModel = (role: "director" | "planner" | "research" | "coder" | "reviewer" | "tester") =>
        modelResolver?.getActiveModelForRole(role) ?? config.geminiModel;

      // Direct single-agent execution mode (saves tokens & runs only the chosen specialist)
      if (directAgent && !followUpInstruction) {
        currentAgent = directAgent;
        await store.updateTask(taskId, { assigneeId: directAgent });

        let directPrompt = `Direct task assigned specifically to you (${directAgent}):\nTitle: ${task.title}\nDetails: ${task.description || "None"}`;
        if (directAgent === "research") {
          const now = new Date();
          const solarDate = new Intl.DateTimeFormat("vi-VN", {
            dateStyle: "full",
            timeZone: "Asia/Ho_Chi_Minh",
          }).format(now);
          const lunarDate = new Intl.DateTimeFormat("vi-VN-u-ca-chinese", {
            dateStyle: "full",
            timeZone: "Asia/Ho_Chi_Minh",
          }).format(now);
          directPrompt = `Current date (Asia/Ho_Chi_Minh): ${solarDate} (Âm lịch: ${lunarDate})\nTask: ${task.title}\nDetails: ${task.description || "None"}\nGather verified facts using web_search or workspace search tools and report structured findings with sources in Vietnamese.`;
        } else if (directAgent === "coder") {
          directPrompt = `Direct implementation task "${task.title}":\n${task.description || task.title}\n\n${outputFolderRule}\nProduce the complete, polished deliverable directly inside the workspace.`;
        } else if (directAgent === "tester") {
          let htmlEntries: string[] = [];
          try {
            const allEntries = await listSafeFileEntriesRecursive(taskWorkspaceRoot);
            htmlEntries = allEntries
              .map((e) => e.path)
              .filter((p) => {
                const lower = p.toLowerCase();
                return lower.endsWith(".html") || lower.endsWith(".htm");
              });
          } catch {
            htmlEntries = [];
          }
          const combinedText = `${task.title} ${task.description}`;
          const mentionedHtml = htmlEntries.find((p) => combinedText.includes(p));
          const primaryEntry =
            mentionedHtml ??
            htmlEntries.find((p) => p.toLowerCase().endsWith("index.html")) ??
            htmlEntries[0] ??
            "";
          directPrompt = `Direct browser QA task "${task.title}".\nDetails: ${task.description || "None"}\nPrimary HTML entry path: ${primaryEntry || "(No HTML file found in workspace)"}\nAvailable HTML pages: ${htmlEntries.join(", ") || "None"}\n\nUse browser_audit and browser_interact on the target HTML page and report clear [TEST: PASS] or [TEST: FAIL] results in Vietnamese.`;
        }

        const directResult = await runAgentTurn({
          taskId,
          userId: task.userId,
          role: directAgent,
          prompt: directPrompt,
          apiKey: config.geminiApiKey,
          model: getModel(directAgent),
          modelResolver,
          workspaceRoot: taskWorkspaceRoot,
          store,
          budget,
          ...(directAgent === "coder"
            ? { defaultOutputFolder, enforceDefaultFolder: !allowCustomPath }
            : {}),
        });

        if (
          directResult.startsWith('{"error":') ||
          directResult.startsWith("Lỗi thực thi:") ||
          directResult.startsWith("Token budget exceeded:") ||
          directResult.startsWith("Đã vượt hạn mức token")
        ) {
          throw new Error(directResult);
        }

        taskCheckpoints.delete(taskId);
        pendingDirectAgents.delete(taskId);
        const doneSnapshot = budget.getSnapshot();
        await store.updateTask(taskId, {
          status: "done",
          tokensUsed: doneSnapshot.tokensUsed,
          costUsd: doneSnapshot.costUsd,
        });
        await memory.saveMemory(
          taskId,
          directAgent,
          `${task.title}: ${directResult.slice(0, 400)}`,
        );
        await store.appendEvent(taskId, {
          type: "task.update",
          taskId,
          title: task.title,
          status: "done",
          priority: task.priority,
          assigneeId: directAgent,
          tokensUsed: doneSnapshot.tokensUsed,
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
          userId: task.userId,
          role: "director",
          prompt: `IMPORTANT TASK: ${task.title}\nDetails: ${task.description || "None"}\nProvide executive direction and key quality criteria for Planner and the team.`,
          apiKey: config.geminiApiKey,
          model: getModel("director"),
          modelResolver,
          workspaceRoot: taskWorkspaceRoot,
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
      if (plan === undefined && !followUpInstruction) {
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
          userId: task.userId,
          role: "planner",
          prompt: `Task: ${task.title}\nDetails: ${task.description || "None"}\n${outputFolderRule}${executiveBrief ? `\nDirector guidance:\n${compactContext(executiveBrief, 1800)}` : ""}${memoryContext}\nCreate a concise plan.`,
          apiKey: config.geminiApiKey,
          model: getModel("planner"),
          modelResolver,
          workspaceRoot: taskWorkspaceRoot,
          store,
          budget,
        });
        checkpoint.plan = plan;
      }

      const resolvedPlan = plan ?? `Task: ${task.title}\n${task.description || ""}`;
      const resolvedRoute =
        checkpoint.route ?? resolveRoute(task.title, task.description, resolvedPlan);
      checkpoint.route = resolvedRoute;

      let researchResult = checkpoint.researchResult;
      if (resolvedRoute.needResearch && researchResult === undefined) {
        currentAgent = "research";
        await store.updateTask(taskId, { assigneeId: "research" });
        if (task.tokensUsed > 0) {
          await store.appendEvent(taskId, {
            type: "agent.say",
            agentId: "research",
            text: "Tiếp tục thực hiện từ bước Research theo kế hoạch đã có.",
          });
        }
        const now = new Date();
        const solarDate = new Intl.DateTimeFormat("vi-VN", {
          dateStyle: "full",
          timeZone: "Asia/Ho_Chi_Minh",
        }).format(now);
        const lunarDate = new Intl.DateTimeFormat("vi-VN-u-ca-chinese", {
          dateStyle: "full",
          timeZone: "Asia/Ho_Chi_Minh",
        }).format(now);
        researchResult = await runAgentTurn({
          taskId,
          userId: task.userId,
          role: "research",
          prompt: `Current date (Asia/Ho_Chi_Minh): ${solarDate} (Âm lịch: ${lunarDate})\nTask: ${task.title}\nDetails: ${task.description || "None"}\nPlan:\n${compactContext(resolvedPlan, 2500)}\n\nYour ONLY job is to gather verified facts: call web_search (for external/live facts) and/or search_text/read_file (for workspace files), then report the exact findings and source URLs. Do NOT try to write files (Coder will write the output file after you).`,
          apiKey: config.geminiApiKey,
          model: getModel("research"),
          modelResolver,
          workspaceRoot: taskWorkspaceRoot,
          store,
          budget,
        });
        checkpoint.researchResult = researchResult;
      }

      let codeResult = checkpoint.codeResult;
      if (resolvedRoute.needCoder && codeResult === undefined) {
        currentAgent = "coder";
        await store.updateTask(taskId, { assigneeId: "coder" });
        if (followUpInstruction) {
          await store.appendEvent(taskId, {
            type: "agent.say",
            agentId: "coder",
            text: `Nhận yêu cầu chỉnh sửa tiếp: ${followUpInstruction}`,
          });
        } else if (task.tokensUsed > 0) {
          await store.appendEvent(taskId, {
            type: "agent.say",
            agentId: "coder",
            text: "Tiếp tục thực hiện từ bước Coder với kế hoạch đã có.",
          });
        }
        const researchSection = researchResult
          ? `\n\nVerified Research Findings (use these exact facts/numbers/sources, do NOT invent data):\n${compactContext(researchResult, 4500)}`
          : "";
        const compactPlan = compactContext(resolvedPlan, 2500);
        const coderPrompt = followUpInstruction
          ? `Follow-up change request for task "${task.title}":\n${followUpInstruction}\n\n${outputFolderRule}\n\nOriginal plan:\n${compactPlan}${researchSection}\n\nInspect existing workspace files and apply the requested changes cleanly.`
          : `Implement this plan for task "${task.title}":\n${compactPlan}\n\n${outputFolderRule}${researchSection}`;
        codeResult = await runAgentTurn({
          taskId,
          userId: task.userId,
          role: "coder",
          prompt: coderPrompt,
          apiKey: config.geminiApiKey,
          model: getModel("coder"),
          modelResolver,
          workspaceRoot: taskWorkspaceRoot,
          store,
          budget,
          defaultOutputFolder,
          enforceDefaultFolder: !allowCustomPath,
        });
        checkpoint.codeResult = codeResult;
      }

      let reviewResult = checkpoint.reviewResult;
      if (resolvedRoute.needReviewer && reviewResult === undefined) {
        currentAgent = "reviewer";
        await store.updateTask(taskId, { assigneeId: "reviewer" });
        if (task.tokensUsed > 0 && checkpoint.codeResult !== undefined) {
          await store.appendEvent(taskId, {
            type: "agent.say",
            agentId: "reviewer",
            text: "Tiếp tục kiểm tra kết quả từ bước Reviewer.",
          });
        }
        const workSummary = compactContext(codeResult ?? researchResult ?? resolvedPlan, 3000);
        reviewResult = await runAgentTurn({
          taskId,
          userId: task.userId,
          role: "reviewer",
          prompt: `Review Coder's changes, syntax, and build/deliverable quality for task "${task.title}":\n${workSummary}`,
          apiKey: config.geminiApiKey,
          model: getModel("reviewer"),
          modelResolver,
          workspaceRoot: taskWorkspaceRoot,
          store,
          budget,
        });
        checkpoint.reviewResult = reviewResult;
      }

      // Discover rendered HTML entry files for browser-only E2E Tester (without giving Tester file tools)
      let testerEntryFiles: string[] = [];
      try {
        const allEntries = await listSafeFileEntriesRecursive(taskWorkspaceRoot);
        const htmlEntries = allEntries
          .map((e) => e.path)
          .filter((p) => {
            const lower = p.toLowerCase();
            return lower.endsWith(".html") || lower.endsWith(".htm");
          });
        const folderPrefix = `${defaultOutputFolder}/`;
        const taskHtmlEntries = htmlEntries.filter((p) => p.startsWith(folderPrefix));
        testerEntryFiles = taskHtmlEntries.length > 0 ? taskHtmlEntries : htmlEntries.slice(0, 3);
      } catch {
        testerEntryFiles = [];
      }

      const shouldRunTester =
        testerEntryFiles.length > 0 &&
        (resolvedRoute.needTester || testerEntryFiles.some((p) => p.startsWith(`${defaultOutputFolder}/`)));

      let testResult = checkpoint.testResult;
      if (shouldRunTester && testResult === undefined) {
        currentAgent = "tester";
        await store.updateTask(taskId, { assigneeId: "tester" });
        if (task.tokensUsed > 0 && checkpoint.reviewResult !== undefined) {
          await store.appendEvent(taskId, {
            type: "agent.say",
            agentId: "tester",
            text: "Tiếp tục kiểm thử trên trình duyệt từ bước Tester.",
          });
        }
        const primaryEntry =
          testerEntryFiles.find((p) => p.toLowerCase().endsWith("index.html")) ??
          testerEntryFiles[0] ??
          "";
        testResult = await runAgentTurn({
          taskId,
          userId: task.userId,
          role: "tester",
          prompt: `Test the final rendered web product for task "${task.title}" in the browser (single pass only).\nTask requirements: ${task.description || task.title}\nPrimary HTML entry path: ${primaryEntry}\nOther HTML pages: ${testerEntryFiles.join(", ")}\n\nUse browser_audit on "${primaryEntry}" first, then use browser_interact to test interactive UI flows (buttons, forms, modals, mobile menu). Report clear [TEST: PASS] or [TEST: FAIL] results in Vietnamese.`,
          apiKey: config.geminiApiKey,
          model: getModel("tester"),
          modelResolver,
          workspaceRoot: taskWorkspaceRoot,
          store,
          budget,
        });
        checkpoint.testResult = testResult;
      }

      const finalSummary = testResult ?? reviewResult ?? codeResult ?? researchResult ?? resolvedPlan;
      if (
        finalSummary.startsWith('{"error":') ||
        finalSummary.startsWith("Lỗi thực thi:") ||
        finalSummary.startsWith("Token budget exceeded:") ||
        finalSummary.startsWith("Đã vượt hạn mức token")
      ) {
        throw new Error(finalSummary);
      }

      let finalOwner =
        shouldRunTester && testResult !== undefined
          ? "tester"
          : resolvedRoute.needReviewer
            ? "reviewer"
            : resolvedRoute.needCoder
              ? "coder"
              : resolvedRoute.needResearch
                ? "research"
                : "planner";
      if (task.priority === "important") {
        finalOwner = "director";
        currentAgent = "director";
        await store.updateTask(taskId, { assigneeId: "director" });
        await runAgentTurn({
          taskId,
          userId: task.userId,
          role: "director",
          prompt: `Final executive sign-off for IMPORTANT task "${task.title}".\nReviewer report:\n${compactContext(finalSummary, 2500)}`,
          apiKey: config.geminiApiKey,
          model: getModel("director"),
          modelResolver,
          workspaceRoot: taskWorkspaceRoot,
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
        `${task.title}: ${finalSummary.slice(0, 400)}`,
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
          : `Lỗi thực thi: ${error instanceof Error ? error.message : "Tác vụ thất bại"}`;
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
      setFollowUp: (taskId, instruction) => {
        pendingFollowUps.set(taskId, instruction);
      },
      setDirectAgent: (taskId, role) => {
        pendingDirectAgents.set(taskId, role);
      },
      clearTaskCheckpoint: (taskId) => {
        taskCheckpoints.delete(taskId);
        pendingFollowUps.delete(taskId);
        pendingDirectAgents.delete(taskId);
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
    setFollowUp: (taskId, instruction) => {
      pendingFollowUps.set(taskId, instruction);
    },
    setDirectAgent: (taskId, role) => {
      pendingDirectAgents.set(taskId, role);
    },
    clearTaskCheckpoint: (taskId) => {
      taskCheckpoints.delete(taskId);
      pendingFollowUps.delete(taskId);
      pendingDirectAgents.delete(taskId);
    },
    close: async () => {
      await worker.close();
      await queue.close();
    },
  };
}
