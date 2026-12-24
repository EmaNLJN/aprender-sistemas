export const POLL_FIRST_MS = 300;
export const POLL_MAX_MS = 2000;
export const GROWTH = 1.5;
export const SUBMIT_RETRY_DELAYS_MS: readonly number[] = [500, 1000];
export const POLL_FAILURE_LIMIT_MS = 30_000;
export const DELAY_NOTICE_MS = 15_000;
export const SAFETY_NET_MS = 12 * 60_000;
export const TURN_LIMIT_MS = 120_000;
export const TURN_JITTER_MS = 1000;

export function pollDelayMs(poll: number): number {
  return Math.min(POLL_MAX_MS, Math.round(POLL_FIRST_MS * GROWTH ** poll));
}

export function turnDelayMs(retryAfterSeconds: number, turn: number, random: () => number): number {
  return Math.round(retryAfterSeconds * 1000 * GROWTH ** turn + random() * TURN_JITTER_MS);
}
