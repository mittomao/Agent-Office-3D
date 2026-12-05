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

export interface SandboxRunOptions {
  timeoutMs?: number;
  mode?: "local" | "docker";
  dockerImage?: string;
}

export function buildDockerSandboxArgs(
  command: string,
  args: readonly string[],
  safeRoot: string,
  dockerImage = "node:20-alpine",
): string[] {
  return [
    "run",
    "--rm",
    "--network=none",
    "--memory=256m",
    "--cpus=0.5",
    "--pids-limit=64",
    "-v",
    `${safeRoot}:/workspace`,
    "-w",
    "/workspace",
    dockerImage,
    command,
    ...args,
  ];
}

export async function runAllowlistedCommand(
  command: string,
  args: readonly string[],
  workspaceRoot: string,
  options: number | SandboxRunOptions = 15_000,
): Promise<{ stdout: string; stderr: string }> {
  const baseCmd = path.basename(command);
  if (!ALLOWED_COMMANDS.has(baseCmd)) {
    throw new SandboxViolationError(`Command not allowlisted: ${command}`);
  }

  const opts: SandboxRunOptions =
    typeof options === "number" ? { timeoutMs: options } : options;
  const timeoutMs = opts.timeoutMs ?? 15_000;
  const mode = opts.mode ?? (process.env.SANDBOX_MODE === "docker" ? "docker" : "local");
  const dockerImage = opts.dockerImage ?? process.env.SANDBOX_DOCKER_IMAGE ?? "node:20-alpine";

  const safeRoot = ensureWorkspaceRoot(workspaceRoot);
  const execBin = mode === "docker" ? "docker" : baseCmd;
  const execArgs =
    mode === "docker"
      ? buildDockerSandboxArgs(baseCmd, args, safeRoot, dockerImage)
      : [...args];

  const { stdout, stderr } = await execFileAsync(execBin, execArgs, {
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

export interface TextSearchMatch {
  path: string;
  line: number;
  text: string;
}

const SKIP_SEARCH_DIRS = new Set(["node_modules", ".git", "dist", ".turbo"]);

export async function searchSafeText(
  workspaceRoot: string,
  query: string,
  relativeDir = ".",
  maxMatches = 30,
): Promise<TextSearchMatch[]> {
  const safeRoot = ensureWorkspaceRoot(workspaceRoot);
  const startDir = resolveSafePath(safeRoot, relativeDir);
  const needle = query.trim().toLowerCase();
  if (!needle) return [];

  const matches: TextSearchMatch[] = [];

  const walk = async (dirPath: string): Promise<void> => {
    if (matches.length >= maxMatches) return;
    const entries = await fs.promises.readdir(dirPath, { withFileTypes: true });
    for (const entry of entries) {
      if (matches.length >= maxMatches) break;
      if (SKIP_SEARCH_DIRS.has(entry.name)) continue;
      const fullPath = path.join(dirPath, entry.name);
      if (entry.isDirectory()) {
        await walk(fullPath);
      } else if (entry.isFile()) {
        try {
          const stat = await fs.promises.stat(fullPath);
          if (stat.size > 512 * 1024) continue;
          const content = await fs.promises.readFile(fullPath, "utf8");
          const lines = content.split("\n");
          for (let i = 0; i < lines.length; i += 1) {
            const lineText = lines[i] ?? "";
            if (lineText.toLowerCase().includes(needle)) {
              matches.push({
                path: path.relative(safeRoot, fullPath),
                line: i + 1,
                text: lineText.trim().slice(0, 200),
              });
              if (matches.length >= maxMatches) break;
            }
          }
        } catch {
          // Ignore binary or unreadable files
        }
      }
    }
  };

  await walk(startDir);
  return matches;
}

export function sanitizeTaskFolderName(title: string, fallbackId: string): string {
  const cleaned = title
    .replace(/[/\\:*?"<>|\0]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\.+|\.+$/g, "")
    .trim()
    .slice(0, 80)
    .trim();

  if (!cleaned || cleaned.toLowerCase() === "users") {
    return fallbackId;
  }
  return cleaned;
}

const EXPLICIT_PATH_OVERRIDE_RE =
  /(?:^|[\s"'`([,])([a-zA-Z0-9._-]+\/[a-zA-Z0-9._/-]+)|thư mục gốc|root folder|root dir|lưu vào thư mục|lưu ở thư mục|lưu tại thư mục|save (?:in|to|into) (?:folder|dir|directory)/i;

export function hasExplicitPathOverride(text: string): boolean {
  return EXPLICIT_PATH_OVERRIDE_RE.test(text);
}

export function applyDefaultOutputFolder(
  rawPath: string,
  defaultOutputFolder: string,
): string {
  const normalized = rawPath.trim().replace(/^\/+/, "").replace(/^\.\//, "");
  if (!normalized) return normalized;
  const prefix = `${defaultOutputFolder}/`;
  if (normalized === defaultOutputFolder || normalized.startsWith(prefix)) {
    return normalized;
  }
  return `${prefix}${normalized}`;
}

export function resolveUserWorkspaceRoot(baseWorkspaceRoot: string, userId?: string): string {
  const safeBase = ensureWorkspaceRoot(baseWorkspaceRoot);
  if (!userId || userId === "user-demo") {
    return safeBase;
  }
  const safeUserId = userId.replace(/[^a-zA-Z0-9_-]/g, "");
  if (!safeUserId) {
    return safeBase;
  }
  const userDir = resolveSafePath(safeBase, path.join("users", safeUserId));
  return ensureWorkspaceRoot(userDir);
}

export async function deleteSafeFile(workspaceRoot: string, targetPath: string): Promise<boolean> {
  const fullPath = resolveSafePath(workspaceRoot, targetPath);
  try {
    const stat = await fs.promises.stat(fullPath);
    if (!stat.isFile()) return false;
    await fs.promises.unlink(fullPath);
    return true;
  } catch {
    return false;
  }
}

export interface WorkspaceFileEntry {
  path: string;
  sizeBytes: number;
  updatedAt: string;
}

export async function listSafeFileEntriesRecursive(
  workspaceRoot: string,
  relativeDir = ".",
  maxFiles = 200,
): Promise<WorkspaceFileEntry[]> {
  const safeRoot = ensureWorkspaceRoot(workspaceRoot);
  const startDir = resolveSafePath(safeRoot, relativeDir);
  const results: WorkspaceFileEntry[] = [];

  const walk = async (dirPath: string): Promise<void> => {
    if (results.length >= maxFiles) return;
    const entries = await fs.promises.readdir(dirPath, { withFileTypes: true });
    for (const entry of entries) {
      if (results.length >= maxFiles) break;
      if (SKIP_SEARCH_DIRS.has(entry.name) || entry.name === ".gitkeep") continue;
      if (dirPath === safeRoot && entry.isDirectory() && entry.name === "users") continue;
      const fullPath = path.join(dirPath, entry.name);
      if (entry.isDirectory()) {
        await walk(fullPath);
      } else if (entry.isFile()) {
        const stat = await fs.promises.stat(fullPath);
        results.push({
          path: path.relative(safeRoot, fullPath).split(path.sep).join("/"),
          sizeBytes: stat.size,
          updatedAt: stat.mtime.toISOString(),
        });
      }
    }
  };

  await walk(startDir);
  return results.sort((a, b) => a.path.localeCompare(b.path));
}

export async function listSafeFilesRecursive(
  workspaceRoot: string,
  relativeDir = ".",
  maxFiles = 200,
): Promise<string[]> {
  const entries = await listSafeFileEntriesRecursive(workspaceRoot, relativeDir, maxFiles);
  return entries.map((e) => e.path);
}
