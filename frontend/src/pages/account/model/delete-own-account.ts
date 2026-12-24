import type { ApiClient, ApiFailure } from '../../../shared/api/http';
import { deleteAccount } from '../api/account-endpoints';

export interface DeleteOwnAccountDependencies {
  readonly client: ApiClient;
  readonly userId: number;
  readonly forgetContentCopy: () => Promise<void>;
}

export interface AccountDeletion {
  readonly message: string | null;
  readonly copyForgotten: Promise<void>;
}

export type DeleteOwnAccountOutcome =
  ({ readonly ok: true } & AccountDeletion) | { readonly ok: false; readonly failure: ApiFailure };

export async function deleteOwnAccount({
  client,
  userId,
  forgetContentCopy,
}: DeleteOwnAccountDependencies): Promise<DeleteOwnAccountOutcome> {
  const deleted = await deleteAccount(client, userId);
  if (!deleted.ok) return deleted;
  const copyForgotten = forgetContentCopy().catch(() => {});
  return { ok: true, message: deleted.value, copyForgotten };
}
