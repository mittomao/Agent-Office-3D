import type { ReactNode } from "react";

interface MarkdownPreviewProps {
  content: string;
}

function renderInline(text: string): ReactNode[] {
  const tokens: ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }
    const raw = match[0];
    key += 1;
    if (raw.startsWith("**") && raw.endsWith("**")) {
      tokens.push(
        <strong key={key} className="font-semibold text-white">
          {raw.slice(2, -2)}
        </strong>,
      );
    } else if (raw.startsWith("`") && raw.endsWith("`")) {
      tokens.push(
        <code
          key={key}
          className="rounded bg-slate-800 px-1 py-0.5 font-mono text-[11px] text-amber-300"
        >
          {raw.slice(1, -1)}
        </code>,
      );
    } else if (raw.startsWith("[")) {
      const linkMatch = /^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/.exec(raw);
      if (linkMatch?.[1] && linkMatch[2]) {
        tokens.push(
          <a
            key={key}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#4C8DF6] underline hover:text-[#6BA1FA]"
          >
            {linkMatch[1]}
          </a>,
        );
      } else {
        tokens.push(raw);
      }
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }
  return tokens;
}

export function MarkdownPreview({ content }: MarkdownPreviewProps) {
  const lines = content.split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  let blockKey = 0;

  while (i < lines.length) {
    const line = lines[i] ?? "";
    const trimmed = line.trim();
    blockKey += 1;

    if (!trimmed) {
      i += 1;
      continue;
    }

    if (trimmed.startsWith("```")) {
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !(lines[i] ?? "").trim().startsWith("```")) {
        codeLines.push(lines[i] ?? "");
        i += 1;
      }
      i += 1;
      blocks.push(
        <pre
          key={blockKey}
          className="overflow-x-auto rounded-lg border border-slate-800 bg-[#0B0F15] p-2.5 font-mono text-[11px] text-slate-200"
        >
          {codeLines.join("\n")}
        </pre>,
      );
      continue;
    }

    if (trimmed.startsWith("### ")) {
      blocks.push(
        <h4 key={blockKey} className="mt-3 text-xs font-bold text-slate-100">
          {renderInline(trimmed.slice(4))}
        </h4>,
      );
      i += 1;
      continue;
    }

    if (trimmed.startsWith("## ")) {
      blocks.push(
        <h3 key={blockKey} className="mt-3 text-sm font-bold text-white">
          {renderInline(trimmed.slice(3))}
        </h3>,
      );
      i += 1;
      continue;
    }

    if (trimmed.startsWith("# ")) {
      blocks.push(
        <h2 key={blockKey} className="border-b border-slate-800 pb-1 text-base font-bold text-white">
          {renderInline(trimmed.slice(2))}
        </h2>,
      );
      i += 1;
      continue;
    }

    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test((lines[i] ?? "").trim())) {
        items.push((lines[i] ?? "").trim().replace(/^[-*]\s+/, ""));
        i += 1;
      }
      blocks.push(
        <ul key={blockKey} className="list-disc space-y-1 pl-5 text-xs text-slate-200">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test((lines[i] ?? "").trim())) {
        items.push((lines[i] ?? "").trim().replace(/^\d+\.\s+/, ""));
        i += 1;
      }
      blocks.push(
        <ol key={blockKey} className="list-decimal space-y-1 pl-5 text-xs text-slate-200">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ol>,
      );
      continue;
    }

    blocks.push(
      <p key={blockKey} className="text-xs leading-relaxed text-slate-200">
        {renderInline(trimmed)}
      </p>,
    );
    i += 1;
  }

  return <div className="space-y-2">{blocks}</div>;
}
