import type { SessionOutcome, SessionSnapshot } from '../../entities/session';
import type { AccessToken, RequestSignIn } from '../../features/sign-in';
import { wait } from '../../shared/lib/wait';
import type { AttemptBudget } from './attempt-budget';

type SessionRead =
  | { readonly kind: 'ready'; readonly contentVersion: string | null }
  | { readonly kind: 'unreachable'; readonly failure: 'network' | 'timeout' | 'status' };

export interface SessionReaderOptions {
  readonly fetchSession: (request: { readonly signal: AbortSignal }) => Promise<SessionOutcome>;
  readonly storeSession: (snapshot: SessionSnapshot) => void;
  readonly requestSignIn: RequestSignIn;
  readonly forgetContentCopy: () => Promise<void>;
  readonly budget: AttemptBudget;
}

export interface SessionReadRequest {
  readonly signal: AbortSignal;
  readonly token?: AccessToken | null;
}

export type ReadSession = (request: SessionReadRequest) => Promise<SessionRead>;

type RateLimited = Extract<SessionOutcome, { kind: 'rate-limited' }>;

function needsAccess(snapshot: SessionSnapshot, token: AccessToken | null): boolean {
  if (token !== null) return true;
  return snapshot.user === null || !snapshot.user.privacyAccepted;
}

async function waitToAskAgain(
  { retryAfterSeconds }: RateLimited,
  signal: AbortSignal,
  budget: AttemptBudget,
): Promise<SessionRead | null> {
  const waitMs = retryAfterSeconds === null ? null : retryAfterSeconds * 1000;
  if (waitMs === null || waitMs > budget.remainingMs()) {
    return { kind: 'unreachable', failure: 'status' };
  }
  await wait(waitMs, signal);
  return signal.aborted ? { kind: 'unreachable', failure: 'timeout' } : null;
}

export function createSessionReader(options: SessionReaderOptions): ReadSession {
  return async ({ signal, token: firstToken = null }) => {
    let token = firstToken;
    for (;;) {
      const outcome = await options.fetchSession({ signal });
      if (outcome.kind === 'unreachable') {
        return { kind: 'unreachable', failure: signal.aborted ? 'timeout' : 'network' };
      }
      if (outcome.kind === 'rate-limited') {
        const failure = await waitToAskAgain(outcome, signal, options.budget);
        if (failure !== null) return failure;
        continue;
      }
      options.storeSession(outcome.snapshot);
      if (outcome.snapshot.user === null) await options.forgetContentCopy();
      if (!needsAccess(outcome.snapshot, token)) {
        return { kind: 'ready', contentVersion: outcome.snapshot.contentVersion };
      }
      const pending = token;
      token = null;
      await options.budget.pausedWhile(() =>
        options.requestSignIn({ presentation: 'page', reason: 'boot', token: pending }),
      );
    }
  };
}
