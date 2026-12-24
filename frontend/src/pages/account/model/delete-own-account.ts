import type { ApiClient, ApiFailure } from '../../../shared/api/http';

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

export const deleteOwnAccount: (
  dependencies: DeleteOwnAccountDependencies,
) => Promise<DeleteOwnAccountOutcome> = () => Promise.reject(new Error('not implemented'));
