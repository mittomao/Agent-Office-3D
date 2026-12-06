import { describe, expect, it } from "vitest";
import { bundleHtmlPreview, resolveWorkspaceAssetPath } from "./bundleHtmlPreview";

describe("resolveWorkspaceAssetPath", () => {
  it("resolves sibling, nested, and parent relative paths", () => {
    expect(resolveWorkspaceAssetPath("Travel website/index.html", "style.css")).toBe(
      "Travel website/style.css",
    );
    expect(resolveWorkspaceAssetPath("Travel website/index.html", "./css/main.css?v=2")).toBe(
      "Travel website/css/main.css",
    );
    expect(resolveWorkspaceAssetPath("Travel website/pages/about.html", "../style.css")).toBe(
      "Travel website/style.css",
    );
    expect(resolveWorkspaceAssetPath("index.html", "app.js")).toBe("app.js");
  });

  it("ignores external URLs, data URIs, and traversal above workspace root", () => {
    expect(
      resolveWorkspaceAssetPath("Travel website/index.html", "https://fonts.googleapis.com/css2"),
    ).toBeNull();
    expect(resolveWorkspaceAssetPath("Travel website/index.html", "//cdn.example.com/a.js")).toBeNull();
    expect(resolveWorkspaceAssetPath("Travel website/index.html", "data:image/png;base64,abc")).toBeNull();
    expect(resolveWorkspaceAssetPath("index.html", "../secret.css")).toBeNull();
  });
});

describe("bundleHtmlPreview", () => {
  it("inlines local stylesheet, script, and svg img while keeping external links untouched", async () => {
    const html = `<!DOCTYPE html>
<html>
<head>
  <link rel="stylesheet" href="https://cdn.example.com/icons.css">
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <img src="logo.svg" alt="Logo">
  <script src="script.js"></script>
</body>
</html>`;

    const files: Record<string, string> = {
      "Travel website/style.css": "body { color: #ff5a5f; }",
      "Travel website/script.js": "console.log('ready');",
      "Travel website/logo.svg": "<svg><circle r='5'/></svg>",
    };

    const result = await bundleHtmlPreview(
      "Travel website/index.html",
      html,
      (relPath) => Promise.resolve(files[relPath] ?? null),
    );

    expect(result).toContain('href="https://cdn.example.com/icons.css"');
    expect(result).not.toContain('href="style.css"');
    expect(result).toContain("body { color: #ff5a5f; }");
    expect(result).toContain('data-inlined-from="Travel website/style.css"');
    expect(result).not.toContain('src="script.js"');
    expect(result).toContain("console.log('ready');");
    expect(result).toContain("data:image/svg+xml;charset=utf-8,");
  });

  it("keeps original tags when referenced local asset does not exist", async () => {
    const html = `<link rel="stylesheet" href="missing.css">`;
    const result = await bundleHtmlPreview("app/index.html", html, () => Promise.resolve(null));
    expect(result).toBe(html);
  });
});
