import type { ApiClient, ApiFailure } from '../../../shared/api/http';

export type ConfirmPasswordOutcome =
  | { readonly ok: true; readonly value: true }
  | { readonly ok: false; readonly failure: ApiFailure };

export async function confirmPassword(
  client: ApiClient,
  userId: number,
  password: string,
): Promise<ConfirmPasswordOutcome> {
  const result = await client.send(
    'POST',
    '/api/auth/confirm-password',
    { password },
    { asUser: userId },
  );
  return result.ok ? { ok: true, value: true } : result;
}
