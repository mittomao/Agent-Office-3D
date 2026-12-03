import { describe, expect, it } from "vitest";
import {
  BudgetExceededError,
  TaskBudgetTracker,
  TaskCancelledError,
} from "../agents/budget.js";

describe("TaskBudgetTracker", () => {
  it("tracks token usage and throws when exceeding tokenBudget", () => {
    const tracker = new TaskBudgetTracker(1000, 10_000);
    const first = tracker.recordUsage(400, 200);
    expect(first.tokensUsed).toBe(600);
    expect(first.costUsd).toBeGreaterThan(0);

    expect(() => tracker.recordUsage(300, 200)).toThrow(BudgetExceededError);
    tracker.dispose();
  });

  it("throws TaskCancelledError when cancelled", () => {
    const tracker = new TaskBudgetTracker(10_000, 10_000);
    tracker.cancel("Người dùng hủy tác vụ");
    expect(() => {
      tracker.assertActive();
    }).toThrow(TaskCancelledError);
    tracker.dispose();
  });
});
