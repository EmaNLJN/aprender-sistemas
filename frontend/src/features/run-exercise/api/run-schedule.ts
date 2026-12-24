export const POLL_FIRST_MS = 300;
export const POLL_MAX_MS = 2000;
export const GROWTH = 1.5;
export const SUBMIT_RETRY_DELAYS_MS: readonly number[] = [500, 1000];
export const POLL_FAILURE_LIMIT_MS = 30_000;
export const DELAY_NOTICE_MS = 15_000;
export const SAFETY_NET_MS = 12 * 60_000;
export const TURN_LIMIT_MS = 120_000;
export const TURN_JITTER_MS = 1000;
export const TURN_MIN_RETRY_AFTER_SECONDS = 1;
export const POLL_RETRY_MAX_MS = 10_000;

export function pollDelayMs(poll: number): number {
  return Math.min(POLL_MAX_MS, Math.round(POLL_FIRST_MS * GROWTH ** poll));
}

export function pollRetryDelayMs(poll: number, retryAfterSeconds: number | null): number {
  const scheduled = pollDelayMs(poll);
  if (retryAfterSeconds === null) return scheduled;
  return Math.min(POLL_RETRY_MAX_MS, Math.max(scheduled, retryAfterSeconds * 1000));
}

export function turnDelayMs(retryAfterSeconds: number, turn: number, random: () => number): number {
  const seconds = Math.max(TURN_MIN_RETRY_AFTER_SECONDS, retryAfterSeconds);
  return Math.round(seconds * 1000 * GROWTH ** turn + random() * TURN_JITTER_MS);
}
