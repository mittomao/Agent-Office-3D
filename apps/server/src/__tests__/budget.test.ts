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

  it("extends tokenBudget and allows continuing after BudgetExceededError", () => {
    const tracker = new TaskBudgetTracker(1000, 10_000);
    expect(() => tracker.recordUsage(800, 400)).toThrow(BudgetExceededError);
    expect(tracker.getSnapshot().tokensUsed).toBe(1200);

    tracker.pauseTimeout();
    const newLimit = tracker.extendBudget(20_000);
    expect(newLimit).toBe(21_200);
    tracker.resumeTimeout();

    expect(() => {
      tracker.assertActive();
    }).not.toThrow();
    const next = tracker.recordUsage(500, 500);
    expect(next.tokensUsed).toBe(2200);
    tracker.dispose();
  });
});
