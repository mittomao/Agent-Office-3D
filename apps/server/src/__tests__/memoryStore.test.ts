import { describe, expect, it } from "vitest";
import { MemoryStore, computeLocalEmbedding, cosineSimilarity } from "../db/memoryStore.js";

describe("MemoryStore", () => {
  it("computes normalized local embeddings and cosine similarity", () => {
    const a = computeLocalEmbedding("Tối ưu kết nối WebSocket thời gian thực");
    const b = computeLocalEmbedding("Kiểm tra độ trễ WebSocket server");
    const c = computeLocalEmbedding("Thiết kế bàn bi-a màu xanh lá");

    expect(cosineSimilarity(a, b)).toBeGreaterThan(cosineSimilarity(a, c));
  });

  it("saves and retrieves relevant memories in fallback mode", async () => {
    const store = new MemoryStore(null);
    await store.saveMemory("task-1", "planner", "Kiến trúc WebSocket dùng Zod validate envelope");
    await store.saveMemory("task-2", "coder", "Trang trí phòng họp kính mờ và đèn trần");

    const results = await store.searchMemories("WebSocket Zod", 1);
    expect(results).toHaveLength(1);
    expect(results[0]?.taskId).toBe("task-1");
  });
});
