import { apiFetch } from "../lib/api";

export type WorkspaceFileFetcher = (relativePath: string) => Promise<string | null>;

function isExternalOrSpecialUrl(url: string): boolean {
  const trimmed = url.trim().toLowerCase();
  return (
    trimmed.length === 0 ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("data:") ||
    trimmed.startsWith("blob:") ||
    trimmed.startsWith("mailto:") ||
    trimmed.startsWith("tel:") ||
    trimmed.startsWith("javascript:") ||
    trimmed.startsWith("#")
  );
}

/**
 * Resolve a relative asset reference (e.g. "style.css", "./css/main.css", "../shared.css")
 * against the directory of an HTML file inside the workspace.
 */
export function resolveWorkspaceAssetPath(htmlPath: string, assetRef: string): string | null {
  if (isExternalOrSpecialUrl(assetRef)) return null;

  // Strip query string / hash
  const cleaned = assetRef.trim().split(/[?#]/)[0] ?? "";
  if (!cleaned) return null;

  // Decode URI components safely (e.g. %20 -> space)
  let decoded = cleaned;
  try {
    decoded = decodeURIComponent(cleaned);
  } catch {
    // Keep original if malformed percent-encoding
  }

  const normalizedHtml = htmlPath.replace(/\\/g, "/");
  const lastSlash = normalizedHtml.lastIndexOf("/");
  const baseSegments =
    decoded.startsWith("/") || lastSlash === -1
      ? []
      : normalizedHtml.slice(0, lastSlash).split("/").filter(Boolean);

  const relSegments = decoded.replace(/^\/+/, "").split("/");
  const stack = [...baseSegments];

  for (const seg of relSegments) {
    if (!seg || seg === ".") continue;
    if (seg === "..") {
      if (stack.length === 0) return null;
      stack.pop();
    } else {
      stack.push(seg);
    }
  }

  return stack.length > 0 ? stack.join("/") : null;
}

export async function fetchWorkspaceTextFile(relativePath: string): Promise<string | null> {
  try {
    const res = await apiFetch(`/workspace/file?path=${encodeURIComponent(relativePath)}`);
    if (!res.ok) return null;
    const data = (await res.json()) as { content?: string };
    return typeof data.content === "string" ? data.content : null;
  } catch {
    return null;
  }
}

interface AssetMatch {
  fullMatch: string;
  resolvedPath: string;
  kind: "css" | "js" | "svg-img";
  attrs?: string;
}

function getAttr(tag: string, name: string): string | null {
  const regex = new RegExp(
    `(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`,
    "i",
  );
  const match = regex.exec(tag);
  return match ? (match[1] ?? match[2] ?? match[3] ?? null) : null;
}

function stripAttr(attrs: string, name: string): string {
  const regex = new RegExp(
    `\\s+${name}\\s*=\\s*(?:"[^"]*"|'[^']*'|[^\\s>]+)`,
    "gi",
  );
  return attrs.replace(regex, "");
}

/**
 * Inline local workspace CSS (<link rel="stylesheet">), JS (<script src="...">),
 * and local SVG <img> references into an HTML document so srcDoc iframes, Blob new tabs,
 * and PDF exports render identically to opening the HTML file directly.
 */
export async function bundleHtmlPreview(
  htmlPath: string,
  htmlContent: string,
  fetcher: WorkspaceFileFetcher = fetchWorkspaceTextFile,
): Promise<string> {
  const matches: AssetMatch[] = [];

  // 1. Collect <link ... rel="stylesheet" ... href="...">
  const linkRegex = /<link\b[^>]*>/gi;
  let linkMatch: RegExpExecArray | null;
  while ((linkMatch = linkRegex.exec(htmlContent)) !== null) {
    const tag = linkMatch[0];
    const rel = getAttr(tag, "rel");
    const href = getAttr(tag, "href");
    if (!rel || !href) continue;
    if (!rel.toLowerCase().split(/\s+/).includes("stylesheet")) continue;
    const resolved = resolveWorkspaceAssetPath(htmlPath, href);
    if (resolved) {
      matches.push({ fullMatch: tag, resolvedPath: resolved, kind: "css" });
    }
  }

  // 2. Collect <script ... src="..."></script>
  const scriptRegex = /<script\b([^>]*)>\s*<\/script>/gi;
  let scriptMatch: RegExpExecArray | null;
  while ((scriptMatch = scriptRegex.exec(htmlContent)) !== null) {
    const tag = scriptMatch[0];
    const attrs = scriptMatch[1] ?? "";
    const src = getAttr(tag, "src");
    if (!src) continue;
    const resolved = resolveWorkspaceAssetPath(htmlPath, src);
    if (resolved) {
      matches.push({ fullMatch: tag, resolvedPath: resolved, kind: "js", attrs });
    }
  }

  // 3. Collect local <img ... src="...svg">
  const imgRegex = /<img\b[^>]*>/gi;
  let imgMatch: RegExpExecArray | null;
  while ((imgMatch = imgRegex.exec(htmlContent)) !== null) {
    const tag = imgMatch[0];
    const src = getAttr(tag, "src");
    if (!src) continue;
    const resolved = resolveWorkspaceAssetPath(htmlPath, src);
    if (resolved?.toLowerCase().endsWith(".svg")) {
      matches.push({ fullMatch: tag, resolvedPath: resolved, kind: "svg-img" });
    }
  }

  if (matches.length === 0) return htmlContent;

  // Deduplicate fetches and run them in parallel
  const uniquePaths = Array.from(new Set(matches.map((m) => m.resolvedPath)));
  const fetchedEntries = await Promise.all(
    uniquePaths.map(async (p) => [p, await fetcher(p)] as const),
  );
  const contentByPath = new Map<string, string | null>(fetchedEntries);

  let bundled = htmlContent;
  for (const item of matches) {
    const assetContent = contentByPath.get(item.resolvedPath);
    if (assetContent === null || assetContent === undefined) continue;

    if (item.kind === "css") {
      const safeCss = assetContent.replace(/<\/style>/gi, "<\\/style>");
      bundled = bundled.replace(
        item.fullMatch,
        `<style data-inlined-from="${item.resolvedPath.replace(/"/g, "&quot;")}">\n${safeCss}\n</style>`,
      );
    } else if (item.kind === "js") {
      const safeJs = assetContent.replace(/<\/script>/gi, "<\\/script>");
      const remainingAttrs = stripAttr(item.attrs ?? "", "src");
      bundled = bundled.replace(
        item.fullMatch,
        `<script${remainingAttrs} data-inlined-from="${item.resolvedPath.replace(/"/g, "&quot;")}">\n${safeJs}\n</script>`,
      );
    } else {
      const dataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(assetContent)}`;
      const updatedImg = item.fullMatch.replace(
        /(\ssrc\s*=\s*)(?:"[^"]*"|'[^']*'|[^\s>]+)/i,
        `$1"${dataUri}"`,
      );
      bundled = bundled.replace(item.fullMatch, updatedImg);
    }
  }

  return bundled;
}
