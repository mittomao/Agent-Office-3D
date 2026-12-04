import { describe, expect, it } from "vitest";
import { isEligibleTextModel, ModelResolver } from "../agents/modelResolver.js";

describe("ModelResolver", () => {
  it("filters out image, audio, embedding, and nano-banana models", () => {
    expect(isEligibleTextModel("models/gemini-3.6-flash", ["generateContent"])).toBe(true);
    expect(isEligibleTextModel("models/gemini-4-neon", ["generateContent"])).toBe(true);
    expect(isEligibleTextModel("models/gemini-3-pro-image", ["generateContent"])).toBe(false);
    expect(isEligibleTextModel("models/gemini-nano-banana-2.1", ["generateContent"])).toBe(false);
    expect(isEligibleTextModel("models/gemini-3.6-flash", ["embedContent"])).toBe(false);
  });

  it("defaults all roles directly to the configured GEMINI_MODEL without trial delays", () => {
    const resolver = new ModelResolver("fake-key", "gemini-3.5-flash-lite", false);
    resolver.setDiscoveredModels([
      "gemini-4-neon",
      "gemini-3.6-flash",
      "gemini-3.5-flash",
      "gemini-3.5-flash-lite",
    ]);

    expect(resolver.getActiveModelForRole("director")).toBe("gemini-3.5-flash-lite");
    expect(resolver.getActiveModelForRole("coder")).toBe("gemini-3.5-flash-lite");
    expect(resolver.getActiveModelForRole("planner")).toBe("gemini-3.5-flash-lite");
    expect(resolver.getActiveModelForRole("research")).toBe("gemini-3.5-flash-lite");
    expect(resolver.getActiveModelForRole("reviewer")).toBe("gemini-3.5-flash-lite");
    expect(resolver.getModelCandidatesForRole("coder")).toEqual(["gemini-3.5-flash-lite"]);
  });

  it("falls back to default model if a manually selected model returns 404, limit: 0, or 503", () => {
    const resolver = new ModelResolver("fake-key", "gemini-3.5-flash-lite", false);
    resolver.setDiscoveredModels(["gemini-4-neon", "gemini-3.6-flash", "gemini-3.5-flash-lite"]);

    resolver.setManualOverride("coder", "gemini-4-neon");
    expect(resolver.getModelCandidatesForRole("coder")).toEqual([
      "gemini-4-neon",
      "gemini-3.5-flash-lite",
    ]);

    expect(resolver.reportModelError("gemini-4-neon", new Error("429 limit: 0"))).toBe("permanent");
    expect(resolver.getAvailableModels()).not.toContain("gemini-4-neon");
    expect(resolver.getActiveModelForRole("coder")).toBe("gemini-3.5-flash-lite");
  });

  it("supports manual override and resetting back to default", () => {
    const resolver = new ModelResolver("fake-key", "gemini-3.5-flash-lite", false);
    resolver.setDiscoveredModels(["gemini-3.6-flash", "gemini-3.5-flash-lite"]);

    resolver.setManualOverride("coder", "gemini-3.6-flash");
    expect(resolver.getActiveModelForRole("coder")).toBe("gemini-3.6-flash");
    expect(resolver.getManualOverride("coder")).toBe("gemini-3.6-flash");

    resolver.setManualOverride("coder", null);
    expect(resolver.getActiveModelForRole("coder")).toBe("gemini-3.5-flash-lite");
    expect(resolver.getManualOverride("coder")).toBeNull();
  });
});
