import { GoogleGenAI } from "@google/genai";
import crypto from "node:crypto";
import { desc } from "drizzle-orm";
import type { DbConnection } from "./client.js";
import { memoriesTable } from "./schema.js";

export interface MemoryItem {
  id: string;
  taskId: string;
  agentId: string;
  summary: string;
  embedding: number[];
}

const LOCAL_DIM = 64;

export function computeLocalEmbedding(text: string): number[] {
  const vec = new Array<number>(LOCAL_DIM).fill(0);
  const normalized = text.toLowerCase().replace(/\s+/g, " ").trim();
  for (let i = 0; i < normalized.length; i += 1) {
    const gram = normalized.slice(i, i + 3);
    let hash = 2166136261;
    for (let j = 0; j < gram.length; j += 1) {
      hash ^= gram.charCodeAt(j);
      hash = Math.imul(hash, 16777619);
    }
    const idx = Math.abs(hash) % LOCAL_DIM;
    vec[idx] = (vec[idx] ?? 0) + 1;
  }
  const norm = Math.hypot(...vec) || 1;
  return vec.map((v) => v / norm);
}

export function cosineSimilarity(a: readonly number[], b: readonly number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < len; i += 1) {
    const va = a[i] ?? 0;
    const vb = b[i] ?? 0;
    dot += va * vb;
    na += va * va;
    nb += vb * vb;
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  return denom > 0 ? dot / denom : 0;
}

export class MemoryStore {
  private readonly items: MemoryItem[] = [];
  private readonly db: DbConnection["db"] | null;
  private readonly apiKey: string;

  constructor(db: DbConnection["db"] | null, apiKey = "") {
    this.db = db;
    this.apiKey = apiKey;
  }

  private async embed(text: string): Promise<number[]> {
    if (!this.apiKey) {
      return computeLocalEmbedding(text);
    }
    try {
      const ai = new GoogleGenAI({ apiKey: this.apiKey });
      const res = await ai.models.embedContent({
        model: "text-embedding-004",
        contents: text,
      });
      const values = res.embeddings?.[0]?.values;
      if (values && values.length > 0) return values;
    } catch {
      // Fallback to local embedding when API is unavailable
    }
    return computeLocalEmbedding(text);
  }

  async saveMemory(taskId: string, agentId: string, summary: string): Promise<void> {
    const clean = summary.trim().slice(0, 1200);
    if (!clean) return;
    const embedding = await this.embed(clean);
    const item: MemoryItem = {
      id: `mem-${crypto.randomUUID().slice(0, 8)}`,
      taskId,
      agentId,
      summary: clean,
      embedding,
    };

    if (this.db) {
      try {
        await this.db.insert(memoriesTable).values(item);
        return;
      } catch {
        // Fallback to in-memory store if DB table isn't migrated yet
      }
    }
    this.items.unshift(item);
    if (this.items.length > 200) this.items.pop();
  }

  async searchMemories(query: string, limit = 3): Promise<MemoryItem[]> {
    const queryVec = await this.embed(query);
    let pool: MemoryItem[] = this.items;

    if (this.db) {
      try {
        const rows = await this.db
          .select()
          .from(memoriesTable)
          .orderBy(desc(memoriesTable.createdAt))
          .limit(100);
        if (rows.length > 0) {
          pool = rows;
        }
      } catch {
        // Fallback to in-memory pool
      }
    }

    return pool
      .map((item) => ({ item, score: cosineSimilarity(queryVec, item.embedding) }))
      .filter((entry) => entry.score > 0.15)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((entry) => entry.item);
  }
}
