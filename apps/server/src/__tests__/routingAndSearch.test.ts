import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { resolveRoute } from "../queue/taskQueue.js";
import {
  listSafeFilesRecursive,
  resolveUserWorkspaceRoot,
  searchSafeText,
} from "../tools/workspaceSandbox.js";

describe("dynamic role routing & workspace search", () => {
  it("activates research when task contains search/research keywords", () => {
    const route = resolveRoute(
      "Tìm kiếm giá vàng hôm nay",
      "Tổng hợp ra file markdown",
      "Kế hoạch thực hiện.\n[ROUTE: research=false, coder=true, reviewer=true]",
    );
    expect(route.needResearch).toBe(true);
    expect(route.needCoder).toBe(true);
    expect(route.needReviewer).toBe(true);
  });

  it("respects Planner ROUTE tag when task is pure coding", () => {
    const route = resolveRoute(
      "Thêm hàm tính tổng",
      "Tạo file utils.ts",
      "Kế hoạch.\n[ROUTE: research=false, coder=true, reviewer=true]",
    );
    expect(route.needResearch).toBe(false);
    expect(route.needCoder).toBe(true);
    expect(route.needReviewer).toBe(true);
  });

  it("searches text safely inside workspace sandbox", async () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "agent-office-search-"));
    try {
      fs.writeFileSync(path.join(tmpRoot, "notes.md"), "Lumina Spa\nMassage thư giãn\n", "utf8");
      const matches = await searchSafeText(tmpRoot, "lumina");
      expect(matches).toHaveLength(1);
      expect(matches[0]).toEqual({
        path: "notes.md",
        line: 1,
        text: "Lumina Spa",
      });
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it("lists nested files recursively while skipping .gitkeep", async () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "agent-office-files-"));
    try {
      fs.writeFileSync(path.join(tmpRoot, ".gitkeep"), "", "utf8");
      fs.mkdirSync(path.join(tmpRoot, "form"), { recursive: true });
      fs.writeFileSync(path.join(tmpRoot, "form", "index.html"), "<h1>Login</h1>", "utf8");
      fs.writeFileSync(path.join(tmpRoot, "report.md"), "# Report", "utf8");
      const files = await listSafeFilesRecursive(tmpRoot);
      expect(files).toEqual(["form/index.html", "report.md"]);

      // Per-user workspace isolation: user-demo uses base root, other users get isolated subdir
      const realTmpRoot = fs.realpathSync(tmpRoot);
      expect(resolveUserWorkspaceRoot(tmpRoot, "user-demo")).toBe(realTmpRoot);
      const userBRoot = resolveUserWorkspaceRoot(tmpRoot, "user-abc123");
      expect(userBRoot).toBe(path.join(realTmpRoot, "users", "user-abc123"));
      fs.writeFileSync(path.join(userBRoot, "private.md"), "# Private", "utf8");
      expect(await listSafeFilesRecursive(userBRoot)).toEqual(["private.md"]);
      // user-demo listing skips the "users" subfolder
      expect(await listSafeFilesRecursive(tmpRoot)).toEqual(["form/index.html", "report.md"]);
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });
});
