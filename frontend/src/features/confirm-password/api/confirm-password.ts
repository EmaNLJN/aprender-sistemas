import type { ApiClient, ApiFailure } from '../../../shared/api/http';

export type ConfirmPasswordOutcome =
  | { readonly ok: true; readonly value: true }
  | { readonly ok: false; readonly failure: ApiFailure };

export const confirmPassword: (
  client: ApiClient,
  userId: number,
  password: string,
) => Promise<ConfirmPasswordOutcome> = () => Promise.reject(new Error('not implemented'));
