import type { AgentRole } from "@agent-office/protocol";
import { GoogleGenAI } from "@google/genai";

const EXCLUDED_MODEL_PATTERNS = [
  "image",
  "tts",
  "audio",
  "video",
  "embedding",
  "nano-banana",
  "omni",
  "aqa",
  "bisoci",
  "robotics",
];

const DISCOVERY_TTL_MS = 30 * 60_000;
const QUOTA_COOLDOWN_MS = 10 * 60_000;
const OVERLOAD_COOLDOWN_MS = 3 * 60_000;

export function isEligibleTextModel(
  rawName: string,
  supportedActions?: readonly string[],
): boolean {
  const name = rawName.replace(/^models\//, "").toLowerCase();
  if (!name.startsWith("gemini-")) return false;
  if (EXCLUDED_MODEL_PATTERNS.some((pat) => name.includes(pat))) return false;
  if (supportedActions && !supportedActions.includes("generateContent")) return false;
  return true;
}

function extractVersion(name: string): number {
  const match = /^gemini-(\d+(?:\.\d+)?)/i.exec(name);
  return match?.[1] ? Number.parseFloat(match[1]) : 1.0;
}

export class ModelResolver {
  private readonly apiKey: string;
  private readonly fallbackModel: string;
  private readonly mockMode: boolean;
  private discovered: string[] = [];
  private lastDiscoveredAt = 0;
  private readonly permanentlyUnavailable = new Set<string>();
  private readonly cooldownUntil = new Map<string, number>();
  private readonly manualOverrides = new Map<AgentRole, string>();

  constructor(apiKey: string, fallbackModel: string, mockMode = false) {
    this.apiKey = apiKey;
    this.fallbackModel = fallbackModel;
    this.mockMode = mockMode;
  }

  setDiscoveredModels(names: readonly string[]): void {
    this.discovered = Array.from(
      new Set(names.map((n) => n.replace(/^models\//, "")).filter((n) => isEligibleTextModel(n))),
    ).sort((a, b) => {
      const vDiff = extractVersion(b) - extractVersion(a);
      return vDiff !== 0 ? vDiff : a.localeCompare(b);
    });
    this.lastDiscoveredAt = Date.now();
  }

  async discover(force = false): Promise<string[]> {
    if (this.mockMode || !this.apiKey) {
      return [this.fallbackModel];
    }
    if (!force && this.discovered.length > 0 && Date.now() - this.lastDiscoveredAt < DISCOVERY_TTL_MS) {
      return this.getAvailableModels();
    }

    try {
      const ai = new GoogleGenAI({ apiKey: this.apiKey });
      const pager = await ai.models.list();
      const found: string[] = [];
      for await (const item of pager) {
        if (item.name && isEligibleTextModel(item.name, item.supportedActions)) {
          found.push(item.name.replace(/^models\//, ""));
        }
      }
      if (found.length > 0) {
        this.setDiscoveredModels(found);
      }
    } catch {
      // Keep previous discovered models or fallbackModel on transient discovery error
    }
    return this.getAvailableModels();
  }

  getAvailableModels(): string[] {
    const healthy = this.discovered.filter((name) => !this.permanentlyUnavailable.has(name));
    return healthy.length > 0 ? healthy : [this.fallbackModel];
  }

  private isCoolingDown(model: string): boolean {
    const until = this.cooldownUntil.get(model);
    if (!until) return false;
    if (Date.now() >= until) {
      this.cooldownUntil.delete(model);
      return false;
    }
    return true;
  }

  getModelCandidatesForRole(role: AgentRole): string[] {
    const candidates: string[] = [];
    const override = this.manualOverrides.get(role);
    if (override && !this.permanentlyUnavailable.has(override) && !this.isCoolingDown(override)) {
      candidates.push(override);
    }
    if (!candidates.includes(this.fallbackModel)) {
      candidates.push(this.fallbackModel);
    }
    return candidates;
  }

  getActiveModelForRole(role: AgentRole): string {
    if (this.mockMode) return "mock";
    return this.getModelCandidatesForRole(role)[0] ?? this.fallbackModel;
  }

  getManualOverride(role: AgentRole): string | null {
    return this.manualOverrides.get(role) ?? null;
  }

  setManualOverride(role: AgentRole, model: string | null): void {
    if (!model) {
      this.manualOverrides.delete(role);
      return;
    }
    this.permanentlyUnavailable.delete(model);
    this.cooldownUntil.delete(model);
    this.manualOverrides.set(role, model);
  }

  reportModelError(model: string, error: unknown): "permanent" | "cooldown" | "other" {
    const msg = error instanceof Error ? error.message : String(error);
    if (
      msg.includes("404") ||
      msg.includes("no longer available") ||
      msg.includes("not found") ||
      msg.includes("limit: 0")
    ) {
      this.permanentlyUnavailable.add(model);
      return "permanent";
    }
    if (msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED") || msg.includes("quota")) {
      this.cooldownUntil.set(model, Date.now() + QUOTA_COOLDOWN_MS);
      return "cooldown";
    }
    if (
      msg.includes("503") ||
      msg.includes("UNAVAILABLE") ||
      msg.includes("high demand") ||
      msg.includes("Model request timed out")
    ) {
      this.cooldownUntil.set(model, Date.now() + OVERLOAD_COOLDOWN_MS);
      return "cooldown";
    }
    return "other";
  }
}
