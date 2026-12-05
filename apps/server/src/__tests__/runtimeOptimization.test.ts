import { describe, expect, it } from "vitest";
import { getGenAiClient } from "../agents/genaiClient.js";
import { AGENT_ROLES } from "../agents/roles.js";
import { truncateToolResult } from "../agents/runtime.js";
import { compactContext } from "../queue/taskQueue.js";

describe("runtime & token optimizations", () => {
  it("reuses cached GoogleGenAI client for identical apiKey", () => {
    const a = getGenAiClient("test-key-alpha");
    const b = getGenAiClient("test-key-alpha");
    const c = getGenAiClient("test-key-beta");
    expect(a).toBe(b);
    expect(a).not.toBe(c);
  });

  it("compacts oversized tool output strings and arrays while preserving small payloads", () => {
    const small = { content: "hello world", entries: ["a.ts", "b.ts"] };
    expect(truncateToolResult(small, 100)).toEqual(small);

    const largeText = "x".repeat(250);
    const largeArray = Array.from({ length: 55 }, (_, i) => `file-${String(i)}.ts`);
    const compacted = truncateToolResult({ content: largeText, entries: largeArray }, 100);

    expect(typeof compacted.content).toBe("string");
    expect(String(compacted.content)).toContain("Đã rút gọn bớt 150 ký tự");
    expect(Array.isArray(compacted.entries)).toBe(true);
    expect((compacted.entries as string[]).length).toBe(40);
    expect(compacted.entriesTruncated).toBe(15);
  });

  it("compacts oversized handoff context cleanly", () => {
    const shortText = "Step 1\nStep 2";
    expect(compactContext(shortText, 100)).toBe(shortText);

    const longText = Array.from({ length: 40 }, (_, i) => `Line ${String(i + 1)}: details`).join(
      "\n",
    );
    const compacted = compactContext(longText, 120);
    expect(compacted.length).toBeLessThan(longText.length);
    expect(compacted).toContain("Đã rút gọn ngữ cảnh bàn giao");
  });

  it("defines appropriate per-role maxSteps", () => {
    expect(AGENT_ROLES.director.maxSteps).toBeLessThanOrEqual(AGENT_ROLES.coder.maxSteps);
    expect(AGENT_ROLES.planner.maxSteps).toBeLessThanOrEqual(AGENT_ROLES.coder.maxSteps);
    expect(AGENT_ROLES.reviewer.maxSteps).toBeLessThanOrEqual(AGENT_ROLES.coder.maxSteps);
  });
});
