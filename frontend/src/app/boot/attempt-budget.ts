export interface AttemptBudget {
  begin(): void;
  remainingMs(): number;
  restartAfter<T>(work: () => Promise<T>): Promise<T>;
  onExpired(listener: () => void): () => void;
}

export interface AttemptBudgetOptions {
  readonly totalMs: number;
  readonly now: () => number;
}

// One timer stands for the budget at a time. A timer that a later one replaced does nothing when it
// fires: the harness of boot-check runs every queued timer on flush() and never cancels one.
export function createAttemptBudget({ totalMs, now }: AttemptBudgetOptions): AttemptBudget {
  const listeners = new Set<() => void>();
  let runningSince: number | null = null;
  let generation = 0;

  function remainingMs(): number {
    if (runningSince === null) return totalMs;
    return Math.max(0, totalMs - (now() - runningSince));
  }

  function arm(): void {
    generation += 1;
    if (runningSince === null || listeners.size === 0) return;
    const armed = generation;
    setTimeout(() => {
      if (armed !== generation) return;
      for (const listener of [...listeners]) listener();
    }, remainingMs());
  }

  function begin(): void {
    runningSince = now();
    arm();
  }

  return {
    begin,
    remainingMs,
    async restartAfter(work) {
      runningSince = null;
      arm();
      try {
        return await work();
      } finally {
        begin();
      }
    },
    onExpired(listener) {
      listeners.add(listener);
      arm();
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
