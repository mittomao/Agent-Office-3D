import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { auditPageInBrowser, closeSharedBrowser, interactInBrowser } from "../tools/browserTester.js";
import { SandboxViolationError } from "../tools/workspaceSandbox.js";

describe("browserTester E2E sandbox", () => {
  afterAll(async () => {
    await closeSharedBrowser();
  });

  it("blocks path traversal outside workspaceRoot", async () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "agent-office-browser-sec-"));
    try {
      await expect(auditPageInBrowser(tmpRoot, "../etc/passwd")).rejects.toThrow(
        SandboxViolationError,
      );
      await expect(
        interactInBrowser(tmpRoot, "../../secret.html", [{ type: "click", selector: "button" }]),
      ).rejects.toThrow(SandboxViolationError);
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it("audits broken local CSS and tests interactive modal/form flows in headless browser", async () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "agent-office-browser-e2e-"));
    try {
      const brokenDir = path.join(tmpRoot, "broken-site");
      fs.mkdirSync(brokenDir, { recursive: true });
      fs.writeFileSync(
        path.join(brokenDir, "index.html"),
        `<!DOCTYPE html><html><head><link rel="stylesheet" href="missing.css"></head><body><h1>Broken</h1></body></html>`,
        "utf8",
      );

      const brokenAudit = await auditPageInBrowser(tmpRoot, "broken-site/index.html");
      if (brokenAudit.error?.includes("Executable doesn't exist")) {
        // Headless browser binary unavailable in this CI/container; skip live browser assertions
        return;
      }

      expect(brokenAudit.failedLocalAssets.some((a) => a.url.endsWith("/missing.css") && a.status === 404)).toBe(true);
      expect(brokenAudit.desktop.appearsUnstyled).toBe(true);

      const healthyDir = path.join(tmpRoot, "healthy-site");
      fs.mkdirSync(healthyDir, { recursive: true });
      fs.writeFileSync(
        path.join(healthyDir, "style.css"),
        `body { font-family: sans-serif; margin: 0; }
         .modal { display: none; }
         .modal.active { display: block; padding: 16px; }
         .toast { display: none; }
         .toast.show { display: block; }`,
        "utf8",
      );
      fs.writeFileSync(
        path.join(healthyDir, "app.js"),
        `document.getElementById("openBtn").addEventListener("click", () => {
           document.getElementById("bookingModal").classList.add("active");
         });
         document.getElementById("bookingForm").addEventListener("submit", (e) => {
           e.preventDefault();
           document.getElementById("toast").classList.add("show");
         });`,
        "utf8",
      );
      fs.writeFileSync(
        path.join(healthyDir, "index.html"),
        `<!DOCTYPE html>
        <html lang="vi">
        <head>
          <meta charset="UTF-8">
          <title>Travel Demo</title>
          <link rel="stylesheet" href="style.css">
        </head>
        <body>
          <h1>Khám phá thế giới</h1>
          <button id="openBtn" type="button">Đặt tour ngay</button>
          <div id="bookingModal" class="modal" role="dialog">
            <form id="bookingForm">
              <input id="guestName" type="text" placeholder="Họ tên">
              <button id="submitBtn" type="submit">Xác nhận</button>
            </form>
          </div>
          <div id="toast" class="toast" role="alert">Đặt tour thành công!</div>
          <script src="app.js"></script>
        </body>
        </html>`,
        "utf8",
      );

      const healthyAudit = await auditPageInBrowser(tmpRoot, "healthy-site/index.html");
      expect(healthyAudit.error).toBeUndefined();
      expect(healthyAudit.failedLocalAssets).toHaveLength(0);
      expect(healthyAudit.consoleErrors).toHaveLength(0);
      expect(healthyAudit.pageErrors).toHaveLength(0);
      expect(healthyAudit.desktop.appearsUnstyled).toBe(false);
      expect(healthyAudit.desktop.horizontalOverflowPx).toBe(0);
      expect(healthyAudit.mobile.horizontalOverflowPx).toBe(0);
      expect(healthyAudit.interactiveElements.some((el) => el.selector === "#openBtn")).toBe(true);

      const interactRes = await interactInBrowser(tmpRoot, "healthy-site/index.html", [
        { type: "click", selector: "#openBtn" },
        { type: "fill", selector: "#guestName", value: "Nguyễn Văn A" },
        { type: "click", selector: "#submitBtn" },
      ]);
      expect(interactRes.error).toBeUndefined();
      expect(interactRes.actionResults.every((r) => r.ok)).toBe(true);
      expect(interactRes.consoleErrors).toHaveLength(0);
      expect(interactRes.pageErrors).toHaveLength(0);
      expect(interactRes.uiDiff.visibleDialogsAfter).toHaveLength(1);
      expect(interactRes.uiDiff.visibleAlertsAfter[0]).toContain("Đặt tour thành công!");
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  }, 20_000);
});
