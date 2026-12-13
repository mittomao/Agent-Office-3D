import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { AGENT_ROLES } from "../agents/roles.js";
import { resolveRoute } from "../queue/taskQueue.js";
import {
  applyDefaultOutputFolder,
  hasExplicitPathOverride,
  listSafeFilesRecursive,
  resolveUserWorkspaceRoot,
  sanitizeTaskFolderName,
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
    expect(route.needTester).toBe(false);
  });

  it("activates tester only for web UI deliverables and keeps Tester free of code/file tools", () => {
    const webRoute = resolveRoute(
      "Tạo website du lịch",
      "Có nút đặt tour và modal",
      "Kế hoạch.\n[ROUTE: research=false, coder=true, reviewer=true, tester=true]",
    );
    expect(webRoute.needTester).toBe(true);

    const docRoute = resolveRoute(
      "Viết kế hoạch marketing Q3",
      "Xuất báo cáo markdown",
      "Kế hoạch.\n[ROUTE: research=false, coder=true, reviewer=true, tester=false]",
    );
    expect(docRoute.needTester).toBe(false);

    expect(AGENT_ROLES.tester.allowedTools).toEqual(["browser_audit", "browser_interact"]);
    expect(AGENT_ROLES.tester.allowedTools).not.toContain("read_file");
    expect(AGENT_ROLES.tester.allowedTools).not.toContain("write_file");
    expect(AGENT_ROLES.tester.allowedTools).not.toContain("run_command");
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

  it("sanitizes task folder names, detects explicit overrides, and prefixes default output paths", () => {
    expect(sanitizeTaskFolderName("Tạo Landing Spa", "task-1")).toBe("Tạo Landing Spa");
    expect(sanitizeTaskFolderName("Báo cáo: Giá vàng / 2026?", "task-2")).toBe(
      "Báo cáo Giá vàng 2026",
    );
    expect(sanitizeTaskFolderName("users", "task-3")).toBe("task-3");
    expect(sanitizeTaskFolderName("...", "task-4")).toBe("task-4");

    expect(hasExplicitPathOverride("Tạo trang web giới thiệu spa đẹp mắt")).toBe(false);
    expect(hasExplicitPathOverride("Tạo trang web và lưu vào bi-a/index.html")).toBe(true);
    expect(hasExplicitPathOverride("Lưu ở thư mục gốc")).toBe(true);

    expect(applyDefaultOutputFolder("index.html", "Tạo Landing Spa")).toBe(
      "Tạo Landing Spa/index.html",
    );
    expect(applyDefaultOutputFolder("Tạo Landing Spa/styles.css", "Tạo Landing Spa")).toBe(
      "Tạo Landing Spa/styles.css",
    );
  });
});
