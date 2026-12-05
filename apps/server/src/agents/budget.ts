export class BudgetExceededError extends Error {
  readonly tokensUsed: number;
  readonly tokenBudget: number;

  constructor(tokensUsed: number, tokenBudget: number) {
    super(`Token budget exceeded: ${String(tokensUsed)}/${String(tokenBudget)}`);
    this.name = "BudgetExceededError";
    this.tokensUsed = tokensUsed;
    this.tokenBudget = tokenBudget;
  }
}

export class TaskCancelledError extends Error {
  constructor(reason = "Task was cancelled or timed out") {
    super(reason);
    this.name = "TaskCancelledError";
  }
}

const INPUT_COST_PER_1M = 0.15;
const OUTPUT_COST_PER_1M = 0.6;

function getModelRates(model?: string): { inputPer1M: number; outputPer1M: number } {
  const lower = (model ?? "").toLowerCase();
  if (lower.includes("lite")) {
    return { inputPer1M: 0.075, outputPer1M: 0.3 };
  }
  if (lower.includes("pro") || lower.startsWith("gemini-4")) {
    return { inputPer1M: 1.25, outputPer1M: 5.0 };
  }
  return { inputPer1M: INPUT_COST_PER_1M, outputPer1M: OUTPUT_COST_PER_1M };
}

export function estimateTokenCostUsd(
  inputTokens: number,
  outputTokens: number,
  model?: string,
): number {
  const rates = getModelRates(model);
  return (
    (inputTokens / 1_000_000) * rates.inputPer1M +
    (outputTokens / 1_000_000) * rates.outputPer1M
  );
}

export class TaskBudgetTracker {
  private tokenBudget: number;
  private readonly timeoutMs: number;
  private tokensUsed = 0;
  private costUsd = 0;
  private readonly controller: AbortController;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(tokenBudget: number, timeoutMs: number, initialTokensUsed = 0) {
    this.tokenBudget = tokenBudget;
    this.timeoutMs = timeoutMs;
    this.tokensUsed = Math.max(0, initialTokensUsed);
    this.controller = new AbortController();
    this.resumeTimeout();
  }

  get signal(): AbortSignal {
    return this.controller.signal;
  }

  getBudgetLimit(): number {
    return this.tokenBudget;
  }

  extendBudget(extraTokens: number): number {
    const safeExtra = Math.max(1000, Math.round(extraTokens));
    this.tokenBudget = Math.max(this.tokenBudget, this.tokensUsed) + safeExtra;
    return this.tokenBudget;
  }

  pauseTimeout(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  resumeTimeout(): void {
    this.pauseTimeout();
    if (this.controller.signal.aborted) return;
    this.timer = setTimeout(() => {
      this.controller.abort(
        new TaskCancelledError(`Task exceeded timeout (${String(this.timeoutMs)}ms)`),
      );
    }, this.timeoutMs);
  }

  cancel(reason?: string): void {
    this.pauseTimeout();
    this.controller.abort(new TaskCancelledError(reason));
  }

  dispose(): void {
    this.pauseTimeout();
  }

  assertActive(): void {
    if (this.controller.signal.aborted) {
      const reason: unknown = this.controller.signal.reason;
      throw reason instanceof Error ? reason : new TaskCancelledError();
    }
    if (this.tokensUsed >= this.tokenBudget) {
      throw new BudgetExceededError(this.tokensUsed, this.tokenBudget);
    }
  }

  recordUsage(
    inputTokens: number,
    outputTokens: number,
    model?: string,
  ): { tokensUsed: number; costUsd: number } {
    const rates = getModelRates(model);
    this.tokensUsed += inputTokens + outputTokens;
    this.costUsd +=
      (inputTokens / 1_000_000) * rates.inputPer1M +
      (outputTokens / 1_000_000) * rates.outputPer1M;

    if (this.tokensUsed > this.tokenBudget) {
      throw new BudgetExceededError(this.tokensUsed, this.tokenBudget);
    }

    return {
      tokensUsed: this.tokensUsed,
      costUsd: Number(this.costUsd.toFixed(6)),
    };
  }

  getSnapshot(): { tokensUsed: number; costUsd: number } {
    return {
      tokensUsed: this.tokensUsed,
      costUsd: Number(this.costUsd.toFixed(6)),
    };
  }
}
