import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const ALLOWED_COMMANDS = new Set(["git", "pnpm", "node", "ls", "cat", "echo"]);
const MAX_OUTPUT_BYTES = 16_384;

export class SandboxViolationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SandboxViolationError";
  }
}

export function ensureWorkspaceRoot(workspaceRoot: string): string {
  const resolved = path.resolve(workspaceRoot);
  fs.mkdirSync(resolved, { recursive: true });
  return fs.realpathSync(resolved);
}

export function resolveSafePath(workspaceRoot: string, targetPath: string): string {
  if (!targetPath || targetPath.includes("\0")) {
    throw new SandboxViolationError("Invalid empty or null-byte path");
  }
  if (path.isAbsolute(targetPath)) {
    throw new SandboxViolationError(`Absolute paths are forbidden: ${targetPath}`);
  }

  const realRoot = ensureWorkspaceRoot(workspaceRoot);
  const candidate = path.resolve(realRoot, targetPath);
  const relative = path.relative(realRoot, candidate);

  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new SandboxViolationError(`Path traversal blocked: ${targetPath}`);
  }

  // Verify existing parent or target does not escape root via symlink
  const checkTarget = fs.existsSync(candidate) ? candidate : path.dirname(candidate);
  if (fs.existsSync(checkTarget)) {
    const realTarget = fs.realpathSync(checkTarget);
    const realRel = path.relative(realRoot, realTarget);
    if (realRel.startsWith("..") || path.isAbsolute(realRel)) {
      throw new SandboxViolationError(`Symlink escape blocked: ${targetPath}`);
    }
  }

  return candidate;
}

export async function readSafeFile(workspaceRoot: string, targetPath: string): Promise<string> {
  const fullPath = resolveSafePath(workspaceRoot, targetPath);
  return fs.promises.readFile(fullPath, "utf8");
}

export async function writeSafeFile(
  workspaceRoot: string,
  targetPath: string,
  content: string,
): Promise<string> {
  const fullPath = resolveSafePath(workspaceRoot, targetPath);
  await fs.promises.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.promises.writeFile(fullPath, content, "utf8");
  return `Wrote ${String(content.length)} bytes to ${targetPath}`;
}

export async function listSafeFiles(workspaceRoot: string, targetDir = "."): Promise<string[]> {
  const fullDir = resolveSafePath(workspaceRoot, targetDir);
  const entries = await fs.promises.readdir(fullDir, { withFileTypes: true });
  return entries.map((e) => (e.isDirectory() ? `${e.name}/` : e.name));
}

export async function runAllowlistedCommand(
  command: string,
  args: readonly string[],
  workspaceRoot: string,
  timeoutMs = 15_000,
): Promise<{ stdout: string; stderr: string }> {
  const baseCmd = path.basename(command);
  if (!ALLOWED_COMMANDS.has(baseCmd)) {
    throw new SandboxViolationError(`Command not allowlisted: ${command}`);
  }

  const safeRoot = ensureWorkspaceRoot(workspaceRoot);
  const { stdout, stderr } = await execFileAsync(baseCmd, [...args], {
    cwd: safeRoot,
    timeout: timeoutMs,
    maxBuffer: MAX_OUTPUT_BYTES,
    shell: false,
  });

  return {
    stdout: stdout.slice(0, MAX_OUTPUT_BYTES),
    stderr: stderr.slice(0, MAX_OUTPUT_BYTES),
  };
}
