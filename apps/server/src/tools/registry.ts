import { Type, type FunctionDeclaration } from "@google/genai";
import { z } from "zod";
import { getGenAiClient } from "../agents/genaiClient.js";
import { auditPageInBrowser, interactInBrowser } from "./browserTester.js";
import {
  listSafeFiles,
  readSafeFile,
  runAllowlistedCommand,
  searchSafeText,
  writeSafeFile,
} from "./workspaceSandbox.js";

export type ToolName =
  | "read_file"
  | "write_file"
  | "list_files"
  | "run_command"
  | "search_text"
  | "web_search"
  | "browser_audit"
  | "browser_interact";

export const TOOL_DECLARATIONS: Record<ToolName, FunctionDeclaration> = {
  read_file: {
    name: "read_file",
    description: "Read a UTF-8 text file inside the sandboxed workspace.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        path: { type: Type.STRING, description: "Relative file path inside workspace." },
      },
      required: ["path"],
    },
  },
  write_file: {
    name: "write_file",
    description: "Write UTF-8 text content to a file inside the sandboxed workspace.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        path: { type: Type.STRING, description: "Relative file path inside workspace." },
        content: { type: Type.STRING, description: "Full text content to write." },
      },
      required: ["path", "content"],
    },
  },
  list_files: {
    name: "list_files",
    description: "List files and directories inside a relative workspace folder.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        dir: { type: Type.STRING, description: "Relative directory path (defaults to '.')." },
      },
    },
  },
  run_command: {
    name: "run_command",
    description: "Run an allowlisted command (git, pnpm, node, ls, cat, echo) in the workspace.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        command: { type: Type.STRING, description: "Allowlisted command name." },
        args: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: "Command arguments.",
        },
      },
      required: ["command"],
    },
  },
  search_text: {
    name: "search_text",
    description: "Search for a text string inside workspace files (case-insensitive).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: "Text query to search for." },
        dir: { type: Type.STRING, description: "Optional relative directory (defaults to '.')." },
      },
      required: ["query"],
    },
  },
  web_search: {
    name: "web_search",
    description:
      "Search the live web using Google Search for up-to-date facts, prices, news, documentation, or external research.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: "Clear web search query." },
      },
      required: ["query"],
    },
  },
  browser_audit: {
    name: "browser_audit",
    description:
      "Open a rendered HTML page in a headless browser on Desktop (1280x800) and Mobile (390x844) to audit layout overflow, loaded stylesheets, broken local assets/images, console/JS errors, and visible interactive elements without reading source code.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        entryPath: {
          type: Type.STRING,
          description: "Relative workspace path to the HTML entry file (e.g. 'Travel website/index.html').",
        },
      },
      required: ["entryPath"],
    },
  },
  browser_interact: {
    name: "browser_interact",
    description:
      "Execute real user interactions (click, fill, select, press, setViewport, wait) on a rendered HTML page in a headless browser and observe UI changes, dialogs/toasts, and runtime errors.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        entryPath: {
          type: Type.STRING,
          description: "Relative workspace path to the HTML entry file.",
        },
        actions: {
          type: Type.ARRAY,
          description: "Up to 10 sequential UI actions to test.",
          items: {
            type: Type.OBJECT,
            properties: {
              type: {
                type: Type.STRING,
                description: "One of: setViewport, click, fill, select, press, wait",
              },
              selector: { type: Type.STRING, description: "CSS selector for click/fill/select/press." },
              value: { type: Type.STRING, description: "Value for fill/select." },
              key: { type: Type.STRING, description: "Key name for press (e.g. 'Enter')." },
              viewport: { type: Type.STRING, description: "'desktop' or 'mobile' for setViewport." },
              ms: { type: Type.NUMBER, description: "Wait duration in ms (0-2000)." },
            },
            required: ["type"],
          },
        },
      },
      required: ["entryPath", "actions"],
    },
  },
};

const ReadArgsSchema = z.object({ path: z.string().min(1) });
const WriteArgsSchema = z.object({ path: z.string().min(1), content: z.string() });
const ListArgsSchema = z.object({ dir: z.string().optional() });
const RunArgsSchema = z.object({
  command: z.string().min(1),
  args: z.array(z.string()).optional().default([]),
});
const SearchTextArgsSchema = z.object({
  query: z.string().min(1),
  dir: z.string().optional(),
});
const WebSearchArgsSchema = z.object({
  query: z.string().min(1),
});
const BrowserAuditArgsSchema = z.object({
  entryPath: z.string().min(1),
});
const BrowserActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("setViewport"), viewport: z.enum(["desktop", "mobile"]) }),
  z.object({ type: z.literal("click"), selector: z.string().min(1) }),
  z.object({ type: z.literal("fill"), selector: z.string().min(1), value: z.string() }),
  z.object({ type: z.literal("select"), selector: z.string().min(1), value: z.string() }),
  z.object({ type: z.literal("press"), selector: z.string().min(1), key: z.string().min(1) }),
  z.object({ type: z.literal("wait"), ms: z.number().finite().min(0).max(2000) }),
]);
const BrowserInteractArgsSchema = z.object({
  entryPath: z.string().min(1),
  actions: z.array(BrowserActionSchema).min(1).max(10),
});

export interface ToolExecutionOptions {
  apiKey?: string;
  model?: string;
  onTokenUsage?: (promptTokens: number, candidateTokens: number) => void;
}

export async function executeSandboxedTool(
  toolName: string,
  rawArgs: unknown,
  allowedTools: readonly ToolName[],
  workspaceRoot: string,
  options?: ToolExecutionOptions,
): Promise<Record<string, unknown>> {
  if (!allowedTools.includes(toolName as ToolName)) {
    return { error: `Tool '${toolName}' is not allowed for this agent role` };
  }

  switch (toolName as ToolName) {
    case "read_file": {
      const { path } = ReadArgsSchema.parse(rawArgs);
      const content = await readSafeFile(workspaceRoot, path);
      return { content };
    }
    case "write_file": {
      const { path, content } = WriteArgsSchema.parse(rawArgs);
      const message = await writeSafeFile(workspaceRoot, path, content);
      return { message };
    }
    case "list_files": {
      const { dir } = ListArgsSchema.parse(rawArgs ?? {});
      const entries = await listSafeFiles(workspaceRoot, dir ?? ".");
      return { entries };
    }
    case "run_command": {
      const { command, args } = RunArgsSchema.parse(rawArgs);
      const result = await runAllowlistedCommand(command, args, workspaceRoot);
      return result;
    }
    case "search_text": {
      const { query, dir } = SearchTextArgsSchema.parse(rawArgs);
      const matches = await searchSafeText(workspaceRoot, query, dir ?? ".");
      return { matches };
    }
    case "web_search": {
      const { query } = WebSearchArgsSchema.parse(rawArgs);
      if (!options?.apiKey) {
        return { error: "GEMINI_API_KEY is not configured for web_search" };
      }
      const ai = getGenAiClient(options.apiKey);
      const searchPrompt = `Search the web and summarize accurate, up-to-date findings with concrete numbers and dates for: ${query}`;
      const candidateModels = Array.from(
        new Set(
          [options.model, "gemini-3.8-flash"].filter((m): m is string => Boolean(m)),
        ),
      );

      let searchResponse = null;
      for (const candidateModel of candidateModels) {
        try {
          searchResponse = await ai.models.generateContent({
            model: candidateModel,
            contents: searchPrompt,
            config: { tools: [{ googleSearch: {} }] },
          });
          break;
        } catch {
          // Try next model or open web fallback
        }
      }

      if (searchResponse) {
        const usage = searchResponse.usageMetadata;
        if (usage && options.onTokenUsage) {
          options.onTokenUsage(usage.promptTokenCount ?? 0, usage.candidatesTokenCount ?? 0);
        }
        const groundingChunks =
          searchResponse.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
        const sources = groundingChunks
          .map((chunk) => ({
            title: chunk.web?.title ?? "",
            uri: chunk.web?.uri ?? "",
          }))
          .filter((s) => s.uri.length > 0);
        return {
          answer: searchResponse.text?.trim() ?? "Không tìm thấy kết quả phù hợp.",
          sources,
        };
      }

      // Open-API fallback (DuckDuckGo Instant Answer + Wikipedia) when Gemini googleSearch quota is unavailable
      const fallbackSnippets: string[] = [];
      const fallbackSources: { title: string; uri: string }[] = [];

      try {
        const ddgUrl = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`;
        const ddgRes = await fetch(ddgUrl);
        if (ddgRes.ok) {
          const ddgData = (await ddgRes.json()) as {
            AbstractText?: string;
            AbstractURL?: string;
            RelatedTopics?: { Text?: string }[];
          };
          if (ddgData.AbstractText) fallbackSnippets.push(ddgData.AbstractText);
          for (const topic of (ddgData.RelatedTopics ?? []).slice(0, 3)) {
            if (topic.Text) fallbackSnippets.push(topic.Text);
          }
          if (ddgData.AbstractURL) {
            fallbackSources.push({ title: "DuckDuckGo", uri: ddgData.AbstractURL });
          }
        }
      } catch {
        // Ignore DuckDuckGo fallback errors
      }

      for (const lang of ["vi", "en"] as const) {
        if (fallbackSnippets.length >= 4) break;
        try {
          const wikiUrl = `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&format=json&srlimit=3`;
          const wikiRes = await fetch(wikiUrl);
          if (wikiRes.ok) {
            const wikiData = (await wikiRes.json()) as {
              query?: { search?: { title: string; snippet: string; pageid: number }[] };
            };
            for (const item of wikiData.query?.search ?? []) {
              const cleanSnippet = item.snippet.replace(/<[^>]+>/g, "").trim();
              if (cleanSnippet) {
                fallbackSnippets.push(`${item.title}: ${cleanSnippet}`);
                fallbackSources.push({
                  title: `Wikipedia (${lang}): ${item.title}`,
                  uri: `https://${lang}.wikipedia.org/?curid=${String(item.pageid)}`,
                });
              }
            }
          }
        } catch {
          // Ignore Wikipedia fallback errors
        }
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

      return {
        answer:
          fallbackSnippets.length > 0
            ? fallbackSnippets.join("\n- ")
            : "Không có kết quả tìm kiếm trực tiếp từ web (Gemini Google Search bị giới hạn quota ở gói miễn phí).",
        currentDate: { solar: solarDate, lunar: lunarDate },
        sources: fallbackSources,
      };
    }
    case "browser_audit": {
      const { entryPath } = BrowserAuditArgsSchema.parse(rawArgs);
      const result = await auditPageInBrowser(workspaceRoot, entryPath);
      return result as unknown as Record<string, unknown>;
    }
    case "browser_interact": {
      const { entryPath, actions } = BrowserInteractArgsSchema.parse(rawArgs);
      const result = await interactInBrowser(workspaceRoot, entryPath, actions);
      return result as unknown as Record<string, unknown>;
    }
  }
}
