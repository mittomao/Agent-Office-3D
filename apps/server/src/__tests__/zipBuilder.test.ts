import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { InMemoryOfficeStore } from "../db/eventStore.js";
import { deleteSafeFile, listSafeFileEntriesRecursive } from "../tools/workspaceSandbox.js";
import { buildZipBuffer } from "../tools/zipBuilder.js";

describe("zipBuilder & workspace file management", () => {
  it("builds a valid ZIP buffer containing local headers, central directory, and EOCD", () => {
    const zip = buildZipBuffer([
      { path: "web/index.html", content: "<h1>Hello Agent Office</h1>" },
      { path: "report.md", content: "# Báo cáo\nNội dung tiếng Việt UTF-8" },
    ]);

    // Local file header signature PK\x03\x04
    expect(zip.readUInt32LE(0)).toBe(0x04034b50);
    // Contains both filenames
    expect(zip.toString("utf8")).toContain("web/index.html");
    expect(zip.toString("utf8")).toContain("report.md");
    // End of central directory signature PK\x05\x06 at tail (22 bytes from end)
    expect(zip.readUInt32LE(zip.length - 22)).toBe(0x06054b50);
    // Entry count in EOCD = 2
    expect(zip.readUInt16LE(zip.length - 14)).toBe(2);
  });

  it("lists metadata entries and safely deletes workspace files", async () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "agent-office-zip-"));
    try {
      fs.writeFileSync(path.join(tmpRoot, "a.md"), "# Hello", "utf8");
      const entries = await listSafeFileEntriesRecursive(tmpRoot);
      expect(entries).toHaveLength(1);
      expect(entries[0]?.path).toBe("a.md");
      expect(entries[0]?.sizeBytes).toBe(7);

      const deleted = await deleteSafeFile(tmpRoot, "a.md");
      expect(deleted).toBe(true);
      expect(await listSafeFileEntriesRecursive(tmpRoot)).toEqual([]);

      const deletedAgain = await deleteSafeFile(tmpRoot, "a.md");
      expect(deletedAgain).toBe(false);
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it("persists, isolates per user, updates, and deletes workspace files in OfficeStore", async () => {
    const store = new InMemoryOfficeStore();
    await store.upsertWorkspaceFile({
      userId: "user-a",
      taskId: "task-1",
      path: "./bi-a/index.html",
      content: "<h1>Bi-a v1</h1>",
    });
    await store.upsertWorkspaceFile({
      userId: "user-b",
      taskId: "task-2",
      path: "bi-a/index.html",
      content: "<h1>User B private</h1>",
    });

    const userAFiles = await store.listWorkspaceFiles("user-a");
    expect(userAFiles).toHaveLength(1);
    expect(userAFiles[0]?.path).toBe("bi-a/index.html");
    expect(userAFiles[0]?.content).toBe("<h1>Bi-a v1</h1>");

    // Upsert overwrites content cleanly
    await store.upsertWorkspaceFile({
      userId: "user-a",
      taskId: "task-1",
      path: "bi-a/index.html",
      content: "<h1>Bi-a v2</h1>",
    });
    const updated = await store.getWorkspaceFile("user-a", "bi-a/index.html");
    expect(updated?.content).toBe("<h1>Bi-a v2</h1>");

    // User B's file remains untouched
    const userBFile = await store.getWorkspaceFile("user-b", "bi-a/index.html");
    expect(userBFile?.content).toBe("<h1>User B private</h1>");

    expect(await store.deleteWorkspaceFile("user-a", "bi-a/index.html")).toBe(true);
    expect(await store.getWorkspaceFile("user-a", "bi-a/index.html")).toBeNull();
  });
});
