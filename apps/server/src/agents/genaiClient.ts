import { GoogleGenAI } from "@google/genai";

const clientCache = new Map<string, GoogleGenAI>();

export function getGenAiClient(apiKey: string): GoogleGenAI {
  const existing = clientCache.get(apiKey);
  if (existing) return existing;
  const created = new GoogleGenAI({ apiKey });
  clientCache.set(apiKey, created);
  return created;
}
