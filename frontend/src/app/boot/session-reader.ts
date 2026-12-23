import type { SessionOutcome, SessionSnapshot } from '../../entities/session';
import type { AccessToken, RequestSignIn } from '../../features/sign-in';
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

export const createSessionReader: (options: SessionReaderOptions) => ReadSession = () => {
  throw new Error('not implemented');
};
