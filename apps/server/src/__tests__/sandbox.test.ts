import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  buildDockerSandboxArgs,
  listSafeFiles,
  resolveSafePath,
  runAllowlistedCommand,
  SandboxViolationError,
  writeSafeFile,
} from "../tools/workspaceSandbox.js";

describe("workspaceSandbox", () => {
  const tempDirs: string[] = [];

  const createSandbox = (): string => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "agent-office-sandbox-"));
    tempDirs.push(dir);
    return dir;
  };

  afterEach(() => {
    for (const dir of tempDirs.splice(0)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("blocks path traversal and absolute paths outside workspace", () => {
    const root = createSandbox();

    expect(() => resolveSafePath(root, "../secret.txt")).toThrow(SandboxViolationError);
    expect(() => resolveSafePath(root, "sub/../../etc/passwd")).toThrow(SandboxViolationError);
    expect(() => resolveSafePath(root, path.resolve(root, "file.txt"))).toThrow(
      SandboxViolationError,
    );
  });

  it("reads, writes, and lists files inside the workspace", async () => {
    const root = createSandbox();
    await writeSafeFile(root, "notes/hello.txt", "xin chao");
    const entries = await listSafeFiles(root, "notes");
    expect(entries).toContain("hello.txt");
  });

  it("blocks commands not on the allowlist", async () => {
    const root = createSandbox();
    await expect(runAllowlistedCommand("rm", ["-rf", "."], root)).rejects.toThrow(
      SandboxViolationError,
    );
    await expect(runAllowlistedCommand("curl", ["https://example.com"], root)).rejects.toThrow(
      SandboxViolationError,
    );
  });

  it("builds isolated Docker container args with network disabled and resource caps", () => {
    const args = buildDockerSandboxArgs("node", ["-v"], "/tmp/ws", "node:20-alpine");
    expect(args).toContain("--network=none");
    expect(args).toContain("--memory=256m");
    expect(args).toContain("--cpus=0.5");
    expect(args).toContain("/tmp/ws:/workspace");
    expect(args.slice(-2)).toEqual(["node", "-v"]);
  });
});
