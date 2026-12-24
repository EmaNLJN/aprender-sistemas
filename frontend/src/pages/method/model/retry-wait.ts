import { retryAfterMessage } from '../../../shared/ui/form';

export interface HeldRefusal {
  readonly generalMessages: readonly string[];
  readonly retryAfterSeconds: number;
  readonly retryAt: number;
}

export interface RetryWait {
  readonly seconds: number;
  readonly messages: readonly string[];
}

export function retryWaitAt(held: HeldRefusal, now: number): RetryWait | null {
  const seconds = Math.ceil((held.retryAt - now) / 1000);
  if (seconds <= 0) return null;
  const firstSentence = retryAfterMessage(held.retryAfterSeconds);
  const messages = held.generalMessages.map((message) =>
    message === firstSentence ? retryAfterMessage(seconds) : message,
  );
  return { seconds, messages };
}
