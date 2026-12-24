import { fetchSession, type SessionOutcome } from '../../../entities/session';
import type { ApiClient, ApiFailure } from '../../../shared/api/http';
import { deleteAccount } from '../api/account-endpoints';
import { mayHaveHappened } from './account-failure';

export interface DeleteOwnAccountDependencies {
  readonly client: ApiClient;
  readonly userId: number;
  readonly forgetContentCopy: () => Promise<void>;
  readonly holdSignIn: () => () => void;
}

export type AccountDeletion =
  | {
      readonly kind: 'deleted';
      readonly message: string | null;
      readonly copyForgotten: Promise<void>;
    }
  | { readonly kind: 'unknown'; readonly copyForgotten: Promise<void> };

export type DeleteOwnAccountOutcome =
  AccountDeletion | { readonly kind: 'failed'; readonly failure: ApiFailure };

type Fate = 'deleted' | 'kept' | 'unknown';

const SESSION_LIMIT_MS = 10_000;

async function askSession(client: ApiClient): Promise<SessionOutcome> {
  const limit = new AbortController();
  const timer = setTimeout(() => limit.abort(), SESSION_LIMIT_MS);
  try {
    return await fetchSession(client, { signal: limit.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function askFate(client: ApiClient, userId: number): Promise<Fate> {
  const session = await askSession(client);
  if (session.kind !== 'session') return 'unknown';
  if (session.snapshot.user === null) return 'deleted';
  return session.snapshot.user.id === userId ? 'kept' : 'unknown';
}

export async function deleteOwnAccount({
  client,
  userId,
  forgetContentCopy,
  holdSignIn,
}: DeleteOwnAccountDependencies): Promise<DeleteOwnAccountOutcome> {
  // Held before the DELETE leaves: the 401 of another request may arrive before the 202.
  const releaseSignIn = holdSignIn();
  const forget = (): Promise<void> => forgetContentCopy().catch(() => {});
  const deleted = await deleteAccount(client, userId);
  if (deleted.ok) return { kind: 'deleted', message: deleted.value, copyForgotten: forget() };
  const fate = mayHaveHappened(deleted.failure) ? await askFate(client, userId) : 'kept';
  if (fate === 'kept') {
    releaseSignIn();
    return { kind: 'failed', failure: deleted.failure };
  }
  if (fate === 'unknown') return { kind: 'unknown', copyForgotten: forget() };
  return { kind: 'deleted', message: null, copyForgotten: forget() };
}
