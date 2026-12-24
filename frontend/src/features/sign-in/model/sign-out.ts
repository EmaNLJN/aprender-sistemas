import type { ApiClient, ApiFailure } from '../../../shared/api/http';
import type { FailureDescription } from '../../../shared/ui/form';

export type SignOutChoice = 'keep' | 'discard';

export interface SignOutLeftover {
  readonly count: number;
  readonly reason: string;
  // Whether what is left can wait in this browser for the account to come back.
  readonly keepable: boolean;
}

export interface SignOutProgress {
  flushNow(): Promise<{ readonly kind: 'sent' } | ({ readonly kind: 'left' } & SignOutLeftover)>;
  afterSignOut(choice: SignOutChoice): void;
  // Nothing of a deleted account stays, not even what an older «Borrar todo» set aside.
  forgetAccount(): void;
}

export type ChooseAfterLeftover = (left: SignOutLeftover) => Promise<SignOutChoice | 'stay'>;

export type SignOutPhase = 'sending' | 'leaving';

export interface SignOutDependencies {
  readonly client: ApiClient;
  readonly userId: number;
  readonly forgetContentCopy: () => Promise<void>;
  readonly progress?: SignOutProgress;
  readonly choose?: ChooseAfterLeftover;
  readonly onPhase?: (phase: SignOutPhase) => void;
}

export type SignOutOutcome =
  | { readonly kind: 'signed-out' }
  | { readonly kind: 'stayed' }
  | { readonly kind: 'failed'; readonly failure: ApiFailure };

const UNAUTHENTICATED = 401;
const ACCOUNT_DISABLED = 'account_disabled';
const ACCOUNT_MISMATCH = 'account_mismatch';
const SIGN_OUT_FAILED = 'No pudimos cerrar la sesión.';

export function signOutFailureMessages(description: FailureDescription): readonly string[] {
  if (description.offerReload || description.retryAfterSeconds !== null) {
    return description.generalMessages;
  }
  return [SIGN_OUT_FAILED];
}

function alreadySignedOut(failure: ApiFailure): boolean {
  if (failure.kind === 'signed-out') return true;
  if (failure.kind !== 'response') return false;
  return failure.status === UNAUTHENTICATED || failure.code === ACCOUNT_DISABLED;
}

// With another account in the session this one is signed out already: what the person chose to
// lose goes now, though the logout fails and says so.
function losesAnyway(failure: ApiFailure, choice: SignOutChoice): boolean {
  if (choice !== 'discard') return false;
  // `account-changed` is what renewing an expired token finds.
  if (failure.kind === 'account-changed') return true;
  return failure.kind === 'response' && failure.code === ACCOUNT_MISMATCH;
}

// FR-068 of D1: the queue goes before the sign-out. Only the person discards (F13): «keep» also
// covers what is written while the logout travels.
async function choiceAfterSending(
  progress: SignOutProgress,
  choose: ChooseAfterLeftover | undefined,
): Promise<SignOutChoice | 'stay'> {
  const flushed = await progress.flushNow();
  if (flushed.kind === 'sent' || choose === undefined) return 'keep';
  const { count, reason, keepable } = flushed;
  return choose({ count, reason, keepable });
}

export async function signOut({
  client,
  userId,
  forgetContentCopy,
  progress,
  choose,
  onPhase,
}: SignOutDependencies): Promise<SignOutOutcome> {
  let choice: SignOutChoice = 'keep';
  if (progress !== undefined) {
    onPhase?.('sending');
    const chosen = await choiceAfterSending(progress, choose);
    if (chosen === 'stay') return { kind: 'stayed' };
    choice = chosen;
  }
  onPhase?.('leaving');
  const result = await client.send('POST', '/api/auth/logout', undefined, { asUser: userId });
  if (!result.ok && !alreadySignedOut(result.failure)) {
    if (losesAnyway(result.failure, choice)) progress?.afterSignOut(choice);
    return { kind: 'failed', failure: result.failure };
  }
  progress?.afterSignOut(choice);
  await forgetContentCopy();
  return { kind: 'signed-out' };
}
