export class BudgetExceededError extends Error {
  constructor(tokensUsed: number, tokenBudget: number) {
    super(`Token budget exceeded: ${String(tokensUsed)}/${String(tokenBudget)}`);
    this.name = "BudgetExceededError";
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

export class TaskBudgetTracker {
  private readonly tokenBudget: number;
  private tokensUsed = 0;
  private costUsd = 0;
  private readonly controller: AbortController;
  private readonly timer: ReturnType<typeof setTimeout>;

  constructor(tokenBudget: number, timeoutMs: number) {
    this.tokenBudget = tokenBudget;
    this.controller = new AbortController();
    this.timer = setTimeout(() => {
      this.controller.abort(new TaskCancelledError(`Task exceeded timeout (${String(timeoutMs)}ms)`));
    }, timeoutMs);
  }

  get signal(): AbortSignal {
    return this.controller.signal;
  }

  cancel(reason?: string): void {
    this.controller.abort(new TaskCancelledError(reason));
  }

  dispose(): void {
    clearTimeout(this.timer);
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

  recordUsage(inputTokens: number, outputTokens: number): { tokensUsed: number; costUsd: number } {
    this.tokensUsed += inputTokens + outputTokens;
    this.costUsd +=
      (inputTokens / 1_000_000) * INPUT_COST_PER_1M +
      (outputTokens / 1_000_000) * OUTPUT_COST_PER_1M;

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
