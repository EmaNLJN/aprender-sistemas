import {
  CHANGE_DELAY_MS,
  CHANGE_MAX_DELAY_MS,
  MINUTE_MS,
  REQUESTS_PER_MINUTE,
  RETRY_DELAYS_MS,
} from './sync-limits';

export interface Scheduler {
  now(): number;
  // Milliseconds that setting the clock does not move; `performance.now()` when not given.
  monotonic?(): number;
  setTimeout(run: () => void, delayMs: number): unknown;
  clearTimeout(handle: unknown): void;
}

export type SendSchedule = ReturnType<typeof createSendSchedule>;

// When the next request goes out (research-d1c.md, R7). There is one timer: the earliest asker wins,
// except that each change moves the timer of the changes before it. `asks` says the request is worth
// making with an empty queue, to hear from the server.
export function createSendSchedule(scheduler: Scheduler, run: (asks: boolean) => void) {
  const requestedAt: number[] = [];
  let timer: unknown = null;
  let timerAt = Infinity;
  let timerFollowsChanges = false;
  let firstChangeAt: number | null = null;
  let retryIndex = 0;
  let notBefore = 0;
  let asks = false;

  function cancel(): void {
    if (timer !== null) scheduler.clearTimeout(timer);
    timer = null;
    timerAt = Infinity;
  }

  function arm(at: number, followsChanges: boolean): void {
    const due = Math.max(at, scheduler.now(), notBefore);
    const moves = followsChanges && timerFollowsChanges;
    if (timer !== null && !moves && timerAt <= due) return;
    cancel();
    timerAt = due;
    timerFollowsChanges = followsChanges;
    timer = scheduler.setTimeout(() => {
      timer = null;
      timerAt = Infinity;
      run(asks);
    }, due - scheduler.now());
  }

  function ask(delayMs: number): void {
    asks = true;
    arm(scheduler.now() + delayMs, false);
  }

  // How long a request has to wait: for Retry-After, or for the limit of the sliding minute.
  function waitMs(): number {
    const now = scheduler.now();
    while (requestedAt.length > 0 && requestedAt[0] <= now - MINUTE_MS) requestedAt.shift();
    const limit = requestedAt.length < REQUESTS_PER_MINUTE ? 0 : requestedAt[0] + MINUTE_MS - now;
    return Math.max(limit, notBefore - now, 0);
  }

  return {
    afterChange(): void {
      const now = scheduler.now();
      firstChangeAt ??= now;
      arm(Math.min(now + CHANGE_DELAY_MS, firstChangeAt + CHANGE_MAX_DELAY_MS), true);
    },
    sendSoon(): void {
      arm(scheduler.now(), false);
    },
    askSoon(): void {
      ask(0);
    },
    retry(retryAfterSeconds: number | null): void {
      const backoff = RETRY_DELAYS_MS[Math.min(retryIndex, RETRY_DELAYS_MS.length - 1)];
      retryIndex += 1;
      if (retryAfterSeconds === null) return ask(backoff);
      // A timer armed earlier would fire before the floor.
      cancel();
      notBefore = scheduler.now() + retryAfterSeconds * 1000;
      ask(retryAfterSeconds * 1000);
    },
    waitMs,
    postpone(asking: boolean): void {
      asks ||= asking;
      arm(scheduler.now() + waitMs(), false);
    },
    requested(): void {
      requestedAt.push(scheduler.now());
      firstChangeAt = null;
      asks = false;
    },
    answered(): void {
      retryIndex = 0;
      notBefore = 0;
    },
    restartBackoff(): void {
      retryIndex = 0;
    },
    cancel,
  };
}
