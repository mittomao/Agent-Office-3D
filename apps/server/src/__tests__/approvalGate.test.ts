import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { InMemoryOfficeStore } from "../db/eventStore.js";
import {
  needsToolApproval,
  requestToolApproval,
  resolveToolApproval,
} from "../tools/approvalGate.js";

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("approvalGate", () => {
  it("requires approval for run_command and existing write_file, but not new write_file", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "approval-gate-"));
    tempDirs.push(root);
    fs.writeFileSync(path.join(root, "existing.txt"), "hello");

    expect(needsToolApproval("run_command", { command: "pnpm", args: ["test"] }, root)).toEqual({
      required: true,
      summary: "Chạy lệnh: pnpm test",
    });

    expect(
      needsToolApproval("write_file", { path: "existing.txt", content: "new" }, root),
    ).toEqual({
      required: true,
      summary: "Ghi đè file đã tồn tại: existing.txt",
    });

    expect(
      needsToolApproval("write_file", { path: "brand_new.txt", content: "hi" }, root),
    ).toEqual({
      required: false,
    });
  });

  it("resolves pending approval requests and emits pending -> approved events", async () => {
    const emitted: string[] = [];
    const store = new InMemoryOfficeStore((env) => {
      if (env.event.type === "approval.request") {
        emitted.push(`${env.event.approvalId}:${env.event.status}`);
      }
    });

    const promise = requestToolApproval({
      taskId: "task-apr-1",
      agentId: "coder",
      tool: "run_command",
      summary: "Chạy lệnh: pnpm test",
      store,
      timeoutMs: 5000,
    });

    // Wait a tick for the pending event to be emitted
    await new Promise((r) => setTimeout(r, 10));
    const pendingId = emitted[0]?.split(":")[0] ?? "";
    expect(pendingId).toMatch(/^apr-/);
    expect(resolveToolApproval(pendingId, true)).toBe(true);

    const approved = await promise;
    expect(approved).toBe(true);
    expect(emitted).toEqual([`${pendingId}:pending`, `${pendingId}:approved`]);
  });
});
