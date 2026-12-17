import fs from "node:fs";
import path from "node:path";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright-core";
import { resolveSafePath, SandboxViolationError } from "./workspaceSandbox.js";

const VIRTUAL_ORIGIN = "http://workspace.local";
const NAV_TIMEOUT_MS = 12_000;
const ACTION_TIMEOUT_MS = 4_000;
const BROWSER_IDLE_TTL_MS = 60_000;

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".htm": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".txt": "text/plain; charset=utf-8",
};

function getMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  return MIME_TYPES[ext] ?? "application/octet-stream";
}

function isPrivateOrLocalHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (lower === "workspace.local") return false;
  if (
    lower === "localhost" ||
    lower === "0.0.0.0" ||
    lower === "::1" ||
    lower === "[::1]" ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal")
  ) {
    return true;
  }
  if (/^127\./.test(lower) || /^10\./.test(lower) || /^192\.168\./.test(lower)) {
    return true;
  }
  if (/^169\.254\./.test(lower)) return true;
  const match172 = /^172\.(\d+)\./.exec(lower);
  if (match172?.[1]) {
    const second = Number.parseInt(match172[1], 10);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

function isBlockedExternalUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === "data:" || parsed.protocol === "blob:" || parsed.protocol === "about:") {
      return false;
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return true;
    }
    return isPrivateOrLocalHostname(parsed.hostname);
  } catch {
    return true;
  }
}

let sharedBrowser: Browser | null = null;
let sharedBrowserPromise: Promise<Browser> | null = null;
let activeBrowserContexts = 0;
let idleBrowserTimer: ReturnType<typeof setTimeout> | null = null;

async function launchSandboxedBrowser(): Promise<Browser> {
  const launchArgs = ["--no-sandbox", "--disable-dev-shm-usage"];
  const explicitBin = process.env.CHROME_BIN?.trim();
  if (explicitBin) {
    return chromium.launch({ executablePath: explicitBin, headless: true, args: launchArgs });
  }
  try {
    return await chromium.launch({ headless: true, args: launchArgs });
  } catch {
    return chromium.launch({ channel: "chrome", headless: true, args: launchArgs });
  }
}

async function acquireSharedBrowser(): Promise<Browser> {
  if (idleBrowserTimer) {
    clearTimeout(idleBrowserTimer);
    idleBrowserTimer = null;
  }
  if (sharedBrowser?.isConnected()) {
    activeBrowserContexts += 1;
    return sharedBrowser;
  }
  sharedBrowserPromise ??= launchSandboxedBrowser()
    .then((b) => {
      sharedBrowser = b;
      b.on("disconnected", () => {
        if (sharedBrowser === b) sharedBrowser = null;
      });
      return b;
    })
    .finally(() => {
      sharedBrowserPromise = null;
    });
  const browser = await sharedBrowserPromise;
  activeBrowserContexts += 1;
  return browser;
}

function releaseSharedBrowser(): void {
  activeBrowserContexts = Math.max(0, activeBrowserContexts - 1);
  if (activeBrowserContexts === 0 && sharedBrowser?.isConnected()) {
    if (idleBrowserTimer) clearTimeout(idleBrowserTimer);
    idleBrowserTimer = setTimeout(() => {
      idleBrowserTimer = null;
      if (activeBrowserContexts === 0 && sharedBrowser) {
        const toClose = sharedBrowser;
        sharedBrowser = null;
        void toClose.close().catch(() => undefined);
      }
    }, BROWSER_IDLE_TTL_MS);
    idleBrowserTimer.unref();
  }
}

export async function closeSharedBrowser(): Promise<void> {
  if (idleBrowserTimer) {
    clearTimeout(idleBrowserTimer);
    idleBrowserTimer = null;
  }
  const toClose = sharedBrowser;
  sharedBrowser = null;
  if (toClose) {
    await toClose.close().catch(() => undefined);
  }
}

export interface FailedAssetItem {
  url: string;
  status: number;
}

export interface InteractiveElementInfo {
  tag: string;
  type?: string;
  text: string;
  selector: string;
  visible: boolean;
}

export interface BrowserAuditResult {
  entryPath: string;
  title: string;
  desktop: {
    width: number;
    height: number;
    horizontalOverflowPx: number;
    scrollHeight: number;
    visibleTextLength: number;
    stylesheetCount: number;
    appearsUnstyled: boolean;
  };
  mobile: {
    width: number;
    height: number;
    horizontalOverflowPx: number;
    scrollHeight: number;
  };
  consoleErrors: string[];
  pageErrors: string[];
  failedLocalAssets: FailedAssetItem[];
  brokenImages: string[];
  interactiveElements: InteractiveElementInfo[];
  error?: string;
}

export type BrowserInteractionAction =
  | { type: "setViewport"; viewport: "desktop" | "mobile" }
  | { type: "click"; selector: string }
  | { type: "fill"; selector: string; value: string }
  | { type: "select"; selector: string; value: string }
  | { type: "press"; selector: string; key: string }
  | { type: "wait"; ms: number };

export interface BrowserInteractResult {
  entryPath: string;
  actionResults: {
    step: number;
    type: string;
    selector?: string;
    ok: boolean;
    error?: string;
  }[];
  consoleErrors: string[];
  pageErrors: string[];
  failedLocalAssets: FailedAssetItem[];
  uiDiff: {
    beforeTitle: string;
    afterTitle: string;
    beforeVisibleTextLength: number;
    afterVisibleTextLength: number;
    beforeHash: string;
    afterHash: string;
    beforeScrollY: number;
    afterScrollY: number;
    visibleDialogsAfter: string[];
    visibleAlertsAfter: string[];
  };
  error?: string;
}

async function setupWorkspaceRouting(
  page: Page,
  workspaceRoot: string,
  failedLocalAssets: FailedAssetItem[],
): Promise<void> {
  await page.route("**/*", async (route) => {
    const reqUrl = route.request().url();
    if (reqUrl.startsWith(VIRTUAL_ORIGIN)) {
      try {
        const parsed = new URL(reqUrl);
        let relPath = parsed.pathname.replace(/^\/+/, "");
        try {
          relPath = decodeURIComponent(relPath);
        } catch {
          // Keep raw pathname if percent-decoding fails
        }
        if (!relPath) relPath = "index.html";

        const safePath = resolveSafePath(workspaceRoot, relPath);
        const body = await fs.promises.readFile(safePath);
        await route.fulfill({
          status: 200,
          contentType: getMimeType(safePath),
          body,
        });
      } catch (err) {
        const status = err instanceof SandboxViolationError ? 403 : 404;
        failedLocalAssets.push({ url: reqUrl.replace(VIRTUAL_ORIGIN, ""), status });
        await route.fulfill({ status, contentType: "text/plain", body: "Not Found" });
      }
      return;
    }

    if (isBlockedExternalUrl(reqUrl)) {
      await route.abort("blockedbyclient");
      return;
    }

    await route.continue();
  });
}

function buildEntryUrl(entryPath: string): string {
  const normalized = entryPath.trim().replace(/^\/+/, "").replace(/\\/g, "/");
  const encodedSegments = normalized.split("/").map((seg) => encodeURIComponent(seg));
  return `${VIRTUAL_ORIGIN}/${encodedSegments.join("/")}`;
}

interface DesktopEvaluateMetrics {
  title: string;
  horizontalOverflowPx: number;
  scrollHeight: number;
  visibleTextLength: number;
  stylesheetCount: number;
  appearsUnstyled: boolean;
  brokenImages: string[];
  interactiveElements: InteractiveElementInfo[];
}

interface MobileEvaluateMetrics {
  horizontalOverflowPx: number;
  scrollHeight: number;
}

interface UiSnapshotState {
  title: string;
  visibleTextLength: number;
  hash: string;
  scrollY: number;
  visibleDialogs: string[];
  visibleAlerts: string[];
}

const DESKTOP_AUDIT_SCRIPT = `(() => {
  const body = document.body;
  const bodyStyle = body ? window.getComputedStyle(body) : null;
  const hasDiscListInNav = Array.from(document.querySelectorAll("nav ul, header ul")).some(
    (ul) => window.getComputedStyle(ul).listStyleType === "disc"
  );
  const brokenImages = Array.from(document.querySelectorAll("img"))
    .filter((img) => img.complete && img.naturalWidth === 0)
    .map((img) => img.getAttribute("src") ?? img.alt ?? "(img)")
    .slice(0, 15);

  const interactiveNodes = Array.from(
    document.querySelectorAll('button, a[href], input, select, textarea, [role="button"]')
  ).slice(0, 25);

  const interactiveElements = interactiveNodes.map((el, idx) => {
    const rect = el.getBoundingClientRect();
    const style = window.getComputedStyle(el);
    const visible =
      style.display !== "none" &&
      style.visibility !== "hidden" &&
      rect.width > 0 &&
      rect.height > 0;
    const idAttr = el.getAttribute("id");
    const nameAttr = el.getAttribute("name");
    const tag = el.tagName.toLowerCase();
    const typeAttr = el.getAttribute("type") ?? undefined;
    let selector = tag;
    if (idAttr) {
      selector = "#" + idAttr;
    } else if (nameAttr) {
      selector = tag + '[name="' + nameAttr + '"]';
    } else {
      const cls = (el.getAttribute("class") ?? "").trim().split(/\\s+/).filter(Boolean)[0];
      selector = cls ? tag + "." + cls : tag + ":nth-of-type(" + String(idx + 1) + ")";
    }
    const label =
      (el.textContent || "").trim().replace(/\\s+/g, " ").slice(0, 60) ||
      el.getAttribute("placeholder") ||
      el.getAttribute("aria-label") ||
      selector;

    return Object.assign(
      { tag, text: label, selector, visible },
      typeAttr ? { type: typeAttr } : {}
    );
  });

  const loadedStylesheets = Array.from(document.styleSheets).filter((sheet) => {
    try {
      return sheet.cssRules.length > 0;
    } catch {
      // Cross-origin stylesheet loaded successfully
      return true;
    }
  }).length;

  const visibleText = (body ? body.innerText : "").trim();
  return {
    title: document.title,
    horizontalOverflowPx: Math.max(
      0,
      Math.round(document.documentElement.scrollWidth - window.innerWidth)
    ),
    scrollHeight: Math.round(document.documentElement.scrollHeight),
    visibleTextLength: visibleText.length,
    stylesheetCount: loadedStylesheets,
    appearsUnstyled:
      loadedStylesheets === 0 ||
      (Boolean(bodyStyle && bodyStyle.fontFamily.includes("Times")) && hasDiscListInNav),
    brokenImages,
    interactiveElements
  };
})()`;

const MOBILE_AUDIT_SCRIPT = `(() => ({
  horizontalOverflowPx: Math.max(
    0,
    Math.round(document.documentElement.scrollWidth - window.innerWidth)
  ),
  scrollHeight: Math.round(document.documentElement.scrollHeight)
}))()`;

const CAPTURE_UI_STATE_SCRIPT = `(() => {
  const isShown = (el) => {
    const st = window.getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return st.display !== "none" && st.visibility !== "hidden" && st.opacity !== "0" && r.height > 0;
  };
  const visibleDialogs = Array.from(
    document.querySelectorAll('[role="dialog"], .modal, .modal.active, .modal.open, dialog[open]')
  )
    .filter(isShown)
    .map((el) => (el.textContent || "").trim().replace(/\\s+/g, " ").slice(0, 120));

  const visibleAlerts = Array.from(
    document.querySelectorAll('[role="alert"], .toast, .toast.show, .alert, .notification')
  )
    .filter(isShown)
    .map((el) => (el.textContent || "").trim().replace(/\\s+/g, " ").slice(0, 120));

  return {
    title: document.title,
    visibleTextLength: (document.body ? document.body.innerText : "").trim().length,
    hash: window.location.hash,
    scrollY: Math.round(window.scrollY),
    visibleDialogs,
    visibleAlerts
  };
})()`;

export async function auditPageInBrowser(
  workspaceRoot: string,
  entryPath: string,
): Promise<BrowserAuditResult> {
  // Validate entryPath before launching browser
  resolveSafePath(workspaceRoot, entryPath);

  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedLocalAssets: FailedAssetItem[] = [];

  let context: BrowserContext | null = null;
  let acquired = false;
  try {
    const browser = await acquireSharedBrowser();
    acquired = true;
    context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text().slice(0, 300));
      }
    });
    page.on("pageerror", (err) => {
      pageErrors.push(err.message.slice(0, 300));
    });

    await setupWorkspaceRouting(page, workspaceRoot, failedLocalAssets);

    const targetUrl = buildEntryUrl(entryPath);
    await page.goto(targetUrl, { waitUntil: "domcontentloaded", timeout: NAV_TIMEOUT_MS });
    await page.waitForTimeout(450);

    const desktopMetrics = await page.evaluate<DesktopEvaluateMetrics>(DESKTOP_AUDIT_SCRIPT);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(200);

    const mobileMetrics = await page.evaluate<MobileEvaluateMetrics>(MOBILE_AUDIT_SCRIPT);

    return {
      entryPath,
      title: desktopMetrics.title,
      desktop: {
        width: 1280,
        height: 800,
        horizontalOverflowPx: desktopMetrics.horizontalOverflowPx,
        scrollHeight: desktopMetrics.scrollHeight,
        visibleTextLength: desktopMetrics.visibleTextLength,
        stylesheetCount: desktopMetrics.stylesheetCount,
        appearsUnstyled: desktopMetrics.appearsUnstyled,
      },
      mobile: {
        width: 390,
        height: 844,
        horizontalOverflowPx: mobileMetrics.horizontalOverflowPx,
        scrollHeight: mobileMetrics.scrollHeight,
      },
      consoleErrors: consoleErrors.slice(0, 15),
      pageErrors: pageErrors.slice(0, 15),
      failedLocalAssets: failedLocalAssets.slice(0, 15),
      brokenImages: desktopMetrics.brokenImages,
      interactiveElements: desktopMetrics.interactiveElements,
    };
  } catch (err) {
    return {
      entryPath,
      title: "",
      desktop: {
        width: 1280,
        height: 800,
        horizontalOverflowPx: 0,
        scrollHeight: 0,
        visibleTextLength: 0,
        stylesheetCount: 0,
        appearsUnstyled: false,
      },
      mobile: {
        width: 390,
        height: 844,
        horizontalOverflowPx: 0,
        scrollHeight: 0,
      },
      consoleErrors,
      pageErrors,
      failedLocalAssets,
      brokenImages: [],
      interactiveElements: [],
      error: err instanceof Error ? err.message : "Lỗi khởi chạy trình duyệt kiểm thử",
    };
  } finally {
    if (context) {
      await context.close().catch(() => undefined);
    }
    if (acquired) {
      releaseSharedBrowser();
    }
  }
}

export async function interactInBrowser(
  workspaceRoot: string,
  entryPath: string,
  actions: readonly BrowserInteractionAction[],
): Promise<BrowserInteractResult> {
  resolveSafePath(workspaceRoot, entryPath);

  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedLocalAssets: FailedAssetItem[] = [];
  const actionResults: BrowserInteractResult["actionResults"] = [];

  let context: BrowserContext | null = null;
  let acquired = false;
  try {
    const browser = await acquireSharedBrowser();
    acquired = true;
    context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text().slice(0, 300));
      }
    });
    page.on("pageerror", (err) => {
      pageErrors.push(err.message.slice(0, 300));
    });

    await setupWorkspaceRouting(page, workspaceRoot, failedLocalAssets);
    await page.goto(buildEntryUrl(entryPath), {
      waitUntil: "domcontentloaded",
      timeout: NAV_TIMEOUT_MS,
    });
    await page.waitForTimeout(300);

    const captureUiState = async (): Promise<UiSnapshotState> =>
      page.evaluate<UiSnapshotState>(CAPTURE_UI_STATE_SCRIPT);

    const beforeState = await captureUiState();

    for (let i = 0; i < Math.min(actions.length, 10); i += 1) {
      const action = actions[i];
      if (!action) continue;
      try {
        switch (action.type) {
          case "setViewport": {
            await page.setViewportSize(
              action.viewport === "mobile"
                ? { width: 390, height: 844 }
                : { width: 1280, height: 800 },
            );
            actionResults.push({ step: i + 1, type: action.type, ok: true });
            break;
          }
          case "click": {
            await page.locator(action.selector).first().click({ timeout: ACTION_TIMEOUT_MS });
            actionResults.push({ step: i + 1, type: action.type, selector: action.selector, ok: true });
            break;
          }
          case "fill": {
            await page
              .locator(action.selector)
              .first()
              .fill(action.value, { timeout: ACTION_TIMEOUT_MS });
            actionResults.push({ step: i + 1, type: action.type, selector: action.selector, ok: true });
            break;
          }
          case "select": {
            await page
              .locator(action.selector)
              .first()
              .selectOption(action.value, { timeout: ACTION_TIMEOUT_MS });
            actionResults.push({ step: i + 1, type: action.type, selector: action.selector, ok: true });
            break;
          }
          case "press": {
            await page
              .locator(action.selector)
              .first()
              .press(action.key, { timeout: ACTION_TIMEOUT_MS });
            actionResults.push({ step: i + 1, type: action.type, selector: action.selector, ok: true });
            break;
          }
          case "wait": {
            await page.waitForTimeout(Math.max(0, Math.min(2000, action.ms)));
            actionResults.push({ step: i + 1, type: action.type, ok: true });
            break;
          }
        }
        await page.waitForTimeout(150);
      } catch (err) {
        actionResults.push({
          step: i + 1,
          type: action.type,
          ...("selector" in action ? { selector: action.selector } : {}),
          ok: false,
          error: err instanceof Error ? err.message.slice(0, 200) : "Thao tác thất bại",
        });
      }
    }

    const afterState = await captureUiState();

    return {
      entryPath,
      actionResults,
      consoleErrors: consoleErrors.slice(0, 15),
      pageErrors: pageErrors.slice(0, 15),
      failedLocalAssets: failedLocalAssets.slice(0, 15),
      uiDiff: {
        beforeTitle: beforeState.title,
        afterTitle: afterState.title,
        beforeVisibleTextLength: beforeState.visibleTextLength,
        afterVisibleTextLength: afterState.visibleTextLength,
        beforeHash: beforeState.hash,
        afterHash: afterState.hash,
        beforeScrollY: beforeState.scrollY,
        afterScrollY: afterState.scrollY,
        visibleDialogsAfter: afterState.visibleDialogs,
        visibleAlertsAfter: afterState.visibleAlerts,
      },
    };
  } catch (err) {
    return {
      entryPath,
      actionResults,
      consoleErrors,
      pageErrors,
      failedLocalAssets,
      uiDiff: {
        beforeTitle: "",
        afterTitle: "",
        beforeVisibleTextLength: 0,
        afterVisibleTextLength: 0,
        beforeHash: "",
        afterHash: "",
        beforeScrollY: 0,
        afterScrollY: 0,
        visibleDialogsAfter: [],
        visibleAlertsAfter: [],
      },
      error: err instanceof Error ? err.message : "Lỗi tương tác trình duyệt",
    };
  } finally {
    if (context) {
      await context.close().catch(() => undefined);
    }
    if (acquired) {
      releaseSharedBrowser();
    }
  }
}
