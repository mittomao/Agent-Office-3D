import { Type, type FunctionDeclaration } from "@google/genai";
import { z } from "zod";
import {
  listSafeFiles,
  readSafeFile,
  runAllowlistedCommand,
  writeSafeFile,
} from "./workspaceSandbox.js";

export type ToolName = "read_file" | "write_file" | "list_files" | "run_command";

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
};

const ReadArgsSchema = z.object({ path: z.string().min(1) });
const WriteArgsSchema = z.object({ path: z.string().min(1), content: z.string() });
const ListArgsSchema = z.object({ dir: z.string().optional() });
const RunArgsSchema = z.object({
  command: z.string().min(1),
  args: z.array(z.string()).optional().default([]),
});

export async function executeSandboxedTool(
  toolName: string,
  rawArgs: unknown,
  allowedTools: readonly ToolName[],
  workspaceRoot: string,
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
  }
}
