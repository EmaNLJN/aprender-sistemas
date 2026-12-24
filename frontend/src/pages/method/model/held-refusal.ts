import type { ResetRefusal } from '../../../features/progress-backup';
import { retryAfterMessage } from '../../../shared/ui/form';

export interface RetryWait {
  readonly seconds: number;
  readonly messages: readonly string[];
}

interface HeldRefusal {
  readonly generalMessages: readonly string[];
  readonly retryAfterSeconds: number;
  readonly retryAt: number;
}

// The server's Retry-After outlives the confirmation that received it, and the page too.
let held: HeldRefusal | null = null;

export function holdRefusal(
  { generalMessages, retryAfterSeconds }: ResetRefusal,
  now: number,
): void {
  if (retryAfterSeconds === null) return;
  held = { generalMessages, retryAfterSeconds, retryAt: now + retryAfterSeconds * 1000 };
}

export function forgetRefusal(): void {
  held = null;
}

export function waitAt(now: number): RetryWait | null {
  if (held === null) return null;
  const { generalMessages, retryAfterSeconds, retryAt } = held;
  const seconds = Math.min(retryAfterSeconds, Math.ceil((retryAt - now) / 1000));
  if (seconds <= 0) return null;
  const firstSentence = retryAfterMessage(retryAfterSeconds);
  const messages = generalMessages.map((message) =>
    message === firstSentence ? retryAfterMessage(seconds) : message,
  );
  return { seconds, messages };
}
