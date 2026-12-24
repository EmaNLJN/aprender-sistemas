import type { ApiClient, ApiFailure } from '../../../shared/api/http';

export type AccountOutcome<T> =
  { readonly ok: true; readonly value: T } | { readonly ok: false; readonly failure: ApiFailure };

export interface PasswordChange {
  readonly current_password: string;
  readonly password: string;
  readonly password_confirmation: string;
}

export interface AccountFile {
  readonly blob: Blob;
  readonly filename: string;
}

const notImplemented = (): Promise<never> => Promise.reject(new Error('not implemented'));

export const changePassword: (
  client: ApiClient,
  userId: number,
  change: PasswordChange,
) => Promise<AccountOutcome<true>> = notImplemented;

export const exportAccountData: (
  client: ApiClient,
  userId: number,
) => Promise<AccountOutcome<AccountFile>> = notImplemented;

export const deleteAccount: (
  client: ApiClient,
  userId: number,
) => Promise<AccountOutcome<string | null>> = notImplemented;
