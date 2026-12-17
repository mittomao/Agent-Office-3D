export type RaceMetricKind = "tokens" | "costUsd" | "turns";

export function computeNiceAxis(rawMax: number, desiredTicks = 6): {
  axisMax: number;
  ticks: number[];
} {
  if (!Number.isFinite(rawMax) || rawMax <= 0) {
    return { axisMax: 1, ticks: [0.2, 0.4, 0.6, 0.8, 1] };
  }

  const roughStep = rawMax / Math.max(2, desiredTicks);
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  const normalized = roughStep / magnitude;

  let niceFraction = 1;
  if (normalized <= 1.2) niceFraction = 1;
  else if (normalized <= 2.2) niceFraction = 2;
  else if (normalized <= 3.2) niceFraction = 2.5;
  else if (normalized <= 6.5) niceFraction = 5;
  else niceFraction = 10;

  const step = niceFraction * magnitude;
  const ticks: number[] = [];
  for (let v = step; v <= rawMax + step * 0.001; v += step) {
    ticks.push(Number(v.toPrecision(6)));
  }

  // Ensure axisMax comfortably accommodates the largest bar + right label padding
  const axisMax = Math.max(rawMax * 1.08, ticks[ticks.length - 1] ?? rawMax);
  return { axisMax, ticks };
}

export function formatRaceValue(value: number, metric: RaceMetricKind): string {
  if (metric === "costUsd") {
    if (value === 0) return "$0";
    if (value < 0.01) return `$${value.toFixed(4)}`;
    if (value < 1) return `$${value.toFixed(3)}`;
    if (value < 1000) return `$${value.toFixed(2)}`;
    return `$${(value / 1000).toFixed(2)}K`;
  }

  if (metric === "turns") {
    return `${Math.round(value).toLocaleString("en-US")} lượt`;
  }

  // tokens
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(2)}M`;
  }
  if (value >= 1_000) {
    const k = value / 1_000;
    return k >= 100
      ? `${Math.round(k).toLocaleString("en-US")}K`
      : `${(Math.round(k * 10) / 10).toFixed(1)}K`;
  }
  return Math.round(value).toLocaleString("en-US");
}

export function formatAxisTick(value: number, metric: RaceMetricKind): string {
  if (metric === "costUsd") {
    if (value < 0.01) return `$${value.toFixed(4)}`;
    if (value < 1) return `$${value.toFixed(2)}`;
    if (value >= 1000) return `$${String(Math.round(value / 1000))}K`;
    return `$${value.toFixed(value % 1 === 0 ? 0 : 1)}`;
  }

  if (metric === "turns") {
    return String(Math.round(value));
  }

  if (value >= 1_000_000) {
    const m = value / 1_000_000;
    return `${m % 1 === 0 ? String(m) : m.toFixed(1)}M`;
  }
  if (value >= 1_000) {
    const k = value / 1_000;
    return `${k % 1 === 0 ? String(k) : k.toFixed(1)}K`;
  }
  return String(Math.round(value));
}
