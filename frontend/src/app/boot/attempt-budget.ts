export interface AttemptBudget {
  begin(): void;
  remainingMs(): number;
  pausedWhile<T>(work: () => Promise<T>): Promise<T>;
  onExpired(listener: () => void): () => void;
}

export interface AttemptBudgetOptions {
  readonly totalMs: number;
  readonly now: () => number;
}

export const createAttemptBudget: (options: AttemptBudgetOptions) => AttemptBudget = () => {
  throw new Error('not implemented');
};
