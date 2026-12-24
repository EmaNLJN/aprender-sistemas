import type { ApiClient, ApiFailure } from '../../../shared/api/http';
import type { FailureDescription } from '../../../shared/ui/form';

export interface SignOutDependencies {
  readonly client: ApiClient;
  readonly userId: number;
  readonly forgetContentCopy: () => Promise<void>;
}

export type SignOutOutcome =
  { readonly kind: 'signed-out' } | { readonly kind: 'failed'; readonly failure: ApiFailure };

const UNAUTHENTICATED = 401;
const ACCOUNT_DISABLED = 'account_disabled';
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

export async function signOut({
  client,
  userId,
  forgetContentCopy,
}: SignOutDependencies): Promise<SignOutOutcome> {
  const result = await client.send('POST', '/api/auth/logout', undefined, { asUser: userId });
  if (!result.ok && !alreadySignedOut(result.failure)) {
    return { kind: 'failed', failure: result.failure };
  }
  await forgetContentCopy();
  return { kind: 'signed-out' };
}
