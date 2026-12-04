import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { resolveRoute } from "../queue/taskQueue.js";
import { searchSafeText } from "../tools/workspaceSandbox.js";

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
});
