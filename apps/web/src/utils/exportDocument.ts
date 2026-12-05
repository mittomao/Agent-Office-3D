function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatInlineMarkdown(raw: string): string {
  let out = escapeHtml(raw);
  // Links [label](url)
  out = out.replace(
    /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g,
    '<a href="$2" target="_blank" rel="noopener noreferrer" style="color:#1d4ed8;text-decoration:underline;">$1</a>',
  );
  // Inline code
  out = out.replace(
    /`([^`]+)`/g,
    '<code style="background:#f1f5f9;padding:1px 4px;border-radius:4px;font-family:monospace;font-size:0.9em;">$1</code>',
  );
  // Bold
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  // Italic
  out = out.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  return out;
}

export function markdownToCleanHtml(markdown: string): string {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i] ?? "";
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith("```")) {
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !(lines[i] ?? "").trim().startsWith("```")) {
        codeLines.push(escapeHtml(lines[i] ?? ""));
        i += 1;
      }
      i += 1;
      blocks.push(
        `<pre style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:12px;overflow-x:auto;font-family:monospace;font-size:12px;line-height:1.5;"><code>${codeLines.join("\n")}</code></pre>`,
      );
      continue;
    }

    // Horizontal rule
    if (/^[-*_]{3,}$/.test(trimmed)) {
      blocks.push('<hr style="border:none;border-top:1px solid #cbd5e1;margin:16px 0;" />');
      i += 1;
      continue;
    }

    // Headings
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch?.[1] && headingMatch[2]) {
      const level = headingMatch[1].length;
      const sizes: Record<number, string> = {
        1: "22px",
        2: "18px",
        3: "15px",
        4: "14px",
      };
      const tag = `h${String(level)}`;
      blocks.push(
        `<${tag} style="font-size:${sizes[level] ?? "14px"};font-weight:700;margin:18px 0 8px;color:#0f172a;">${formatInlineMarkdown(headingMatch[2])}</${tag}>`,
      );
      i += 1;
      continue;
    }

    // GFM Table
    if (
      trimmed.includes("|") &&
      i + 1 < lines.length &&
      /^\|?[\s:-]+\|[\s|:-]+$/.test((lines[i + 1] ?? "").trim())
    ) {
      const parseRow = (row: string) =>
        row
          .trim()
          .replace(/^\|/, "")
          .replace(/\|$/, "")
          .split("|")
          .map((c) => c.trim());

      const headers = parseRow(trimmed);
      i += 2;
      const bodyRows: string[][] = [];
      while (i < lines.length && (lines[i] ?? "").includes("|") && (lines[i] ?? "").trim()) {
        bodyRows.push(parseRow(lines[i] ?? ""));
        i += 1;
      }
      const thead = `<thead><tr>${headers
        .map(
          (h) =>
            `<th style="border:1px solid #cbd5e1;background:#f1f5f9;padding:8px 10px;text-align:left;font-weight:600;">${formatInlineMarkdown(h)}</th>`,
        )
        .join("")}</tr></thead>`;
      const tbody = `<tbody>${bodyRows
        .map(
          (row) =>
            `<tr>${row
              .map(
                (cell) =>
                  `<td style="border:1px solid #cbd5e1;padding:7px 10px;">${formatInlineMarkdown(cell)}</td>`,
              )
              .join("")}</tr>`,
        )
        .join("")}</tbody>`;
      blocks.push(
        `<table style="border-collapse:collapse;width:100%;margin:12px 0;font-size:13px;">${thead}${tbody}</table>`,
      );
      continue;
    }

    // Blockquote
    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && (lines[i] ?? "").trim().startsWith(">")) {
        quoteLines.push(formatInlineMarkdown((lines[i] ?? "").trim().replace(/^>\s?/, "")));
        i += 1;
      }
      blocks.push(
        `<blockquote style="border-left:3px solid #3b82f6;margin:12px 0;padding:6px 12px;background:#f8fafc;color:#334155;">${quoteLines.join("<br />")}</blockquote>`,
      );
      continue;
    }

    // Unordered list
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*+]\s+/.test((lines[i] ?? "").trim())) {
        items.push(
          `<li style="margin:4px 0;">${formatInlineMarkdown((lines[i] ?? "").trim().replace(/^[-*+]\s+/, ""))}</li>`,
        );
        i += 1;
      }
      blocks.push(`<ul style="margin:8px 0 12px;padding-left:22px;">${items.join("")}</ul>`);
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test((lines[i] ?? "").trim())) {
        items.push(
          `<li style="margin:4px 0;">${formatInlineMarkdown((lines[i] ?? "").trim().replace(/^\d+\.\s+/, ""))}</li>`,
        );
        i += 1;
      }
      blocks.push(`<ol style="margin:8px 0 12px;padding-left:22px;">${items.join("")}</ol>`);
      continue;
    }

    // Paragraph
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      (lines[i] ?? "").trim() &&
      !/^(#{1,4}\s+|[-*+]\s+|\d+\.\s+|```|>|[-*_]{3,}$)/.test((lines[i] ?? "").trim())
    ) {
      paraLines.push(formatInlineMarkdown((lines[i] ?? "").trim()));
      i += 1;
    }
    blocks.push(`<p style="margin:8px 0;line-height:1.65;">${paraLines.join("<br />")}</p>`);
  }

  return blocks.join("\n");
}

export async function copyMarkdownAsRichText(markdown: string): Promise<void> {
  const html = `<div style="font-family:system-ui,-apple-system,sans-serif;font-size:14px;color:#0f172a;line-height:1.6;">${markdownToCleanHtml(markdown)}</div>`;
  if (typeof ClipboardItem !== "undefined" && typeof navigator.clipboard.write === "function") {
    const item = new ClipboardItem({
      "text/html": new Blob([html], { type: "text/html" }),
      "text/plain": new Blob([markdown], { type: "text/plain" }),
    });
    await navigator.clipboard.write([item]);
    return;
  }
  await navigator.clipboard.writeText(markdown);
}

export function exportDocumentToPdf(
  title: string,
  content: string,
  type: "markdown" | "html",
): void {
  const docHtml =
    type === "html"
      ? content
      : `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page { size: A4; margin: 18mm; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #0f172a;
      background: #ffffff;
      max-width: 800px;
      margin: 0 auto;
      padding: 24px;
      font-size: 14px;
      line-height: 1.65;
    }
    @media print {
      body { padding: 0; max-width: none; }
    }
  </style>
</head>
<body>
  ${markdownToCleanHtml(content)}
</body>
</html>`;

  const blob = new Blob([docHtml], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const win = window.open(url, "_blank", "width=960,height=800");
  if (!win) {
    URL.revokeObjectURL(url);
    return;
  }
  win.addEventListener(
    "load",
    () => {
      win.focus();
      win.print();
      setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 60_000);
    },
    { once: true },
  );
}
