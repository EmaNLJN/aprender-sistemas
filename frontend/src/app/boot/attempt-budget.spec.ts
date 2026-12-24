import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAttemptBudget } from './attempt-budget';

const TOTAL_MS = 20_000;

function startedBudget() {
  const budget = createAttemptBudget({ totalMs: TOTAL_MS, now: () => Date.now() });
  budget.begin();
  return budget;
}

describe('the attempt budget', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('expires once the 20 s are spent, and not before', async () => {
    const budget = startedBudget();
    const expired = vi.fn();
    budget.onExpired(expired);
    await vi.advanceTimersByTimeAsync(TOTAL_MS - 1);
    expect(expired).not.toHaveBeenCalled();
    expect(budget.remainingMs()).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(expired).toHaveBeenCalledOnce();
    expect(budget.remainingMs()).toBe(0);
  });

  it('keeps counting for a listener that arrives later: 15 s spent leave 5 s', async () => {
    const budget = startedBudget();
    await vi.advanceTimersByTimeAsync(15_000);
    const expired = vi.fn();
    budget.onExpired(expired);
    await vi.advanceTimersByTimeAsync(4_999);
    expect(expired).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(expired).toHaveBeenCalledOnce();
  });

  it('stops while restartAfter waits, and starts whole again afterwards', async () => {
    const budget = startedBudget();
    const expired = vi.fn();
    budget.onExpired(expired);
    await vi.advanceTimersByTimeAsync(18_000);
    let finishSignIn: () => void = () => {};
    const signIn = budget.restartAfter(
      () =>
        new Promise<void>((resolve) => {
          finishSignIn = resolve;
        }),
    );
    await vi.advanceTimersByTimeAsync(120_000);
    expect(expired).not.toHaveBeenCalled();
    finishSignIn();
    await signIn;
    expect(budget.remainingMs()).toBe(TOTAL_MS);
    await vi.advanceTimersByTimeAsync(TOTAL_MS - 1);
    expect(expired).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(expired).toHaveBeenCalledOnce();
  });

  it('starts whole again after the work fails too', async () => {
    const budget = startedBudget();
    await vi.advanceTimersByTimeAsync(18_000);
    await expect(budget.restartAfter(() => Promise.reject(new Error('closed')))).rejects.toThrow(
      'closed',
    );
    await vi.advanceTimersByTimeAsync(5_000);
    expect(budget.remainingMs()).toBe(15_000);
  });

  it('starts a whole budget again with begin', async () => {
    const budget = startedBudget();
    const expired = vi.fn();
    budget.onExpired(expired);
    await vi.advanceTimersByTimeAsync(15_000);
    budget.begin();
    await vi.advanceTimersByTimeAsync(TOTAL_MS - 1);
    expect(expired).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(expired).toHaveBeenCalledOnce();
  });

  it('leaves a removed listener and a replaced timer harmless, even if clearTimeout does nothing', async () => {
    vi.stubGlobal('clearTimeout', () => {});
    const budget = startedBudget();
    const removed = vi.fn();
    const stop = budget.onExpired(removed);
    stop();
    const kept = vi.fn();
    budget.onExpired(kept);
    budget.begin();
    await vi.advanceTimersByTimeAsync(TOTAL_MS);
    expect(removed).not.toHaveBeenCalled();
    expect(kept).toHaveBeenCalledOnce();
  });
});
