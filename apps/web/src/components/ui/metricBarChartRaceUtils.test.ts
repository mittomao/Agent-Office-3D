import { describe, expect, it } from "vitest";
import { computeNiceAxis, formatAxisTick, formatRaceValue } from "./metricBarChartRaceUtils";

describe("metricBarChartRaceUtils", () => {
  it("computes clean ascending axis ticks covering rawMax", () => {
    const { axisMax, ticks } = computeNiceAxis(337_000, 6);
    expect(ticks.length).toBeGreaterThanOrEqual(4);
    expect(axisMax).toBeGreaterThan(337_000);
    for (let i = 1; i < ticks.length; i += 1) {
      expect(ticks[i] ?? 0).toBeGreaterThan(ticks[i - 1] ?? -1);
    }
  });

  it("formats token, costUsd, and turns values cleanly", () => {
    expect(formatRaceValue(337_000, "tokens")).toBe("337K");
    expect(formatRaceValue(12_450, "tokens")).toBe("12.5K");
    expect(formatRaceValue(1_250_000, "tokens")).toBe("1.25M");
    expect(formatRaceValue(0.0042, "costUsd")).toBe("$0.0042");
    expect(formatRaceValue(12.5, "costUsd")).toBe("$12.50");
    expect(formatRaceValue(7, "turns")).toBe("7 lượt");

    expect(formatAxisTick(50_000, "tokens")).toBe("50K");
    expect(formatAxisTick(0.25, "costUsd")).toBe("$0.25");
    expect(formatAxisTick(10, "turns")).toBe("10");
  });
});
