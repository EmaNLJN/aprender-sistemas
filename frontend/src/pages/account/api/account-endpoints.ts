import type { ApiClient, ApiFailure } from '../../../shared/api/http';
import { isPlainObject } from '../../../shared/lib/is-plain-object';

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

const NAMELESS_FILE = 'taller-datos.json';

export async function changePassword(
  client: ApiClient,
  userId: number,
  change: PasswordChange,
): Promise<AccountOutcome<true>> {
  const result = await client.send('PUT', '/api/me/password', change, { asUser: userId });
  return result.ok ? { ok: true, value: true } : result;
}

// A 200 may be the page of a captive portal or a stream cut by the server (FR-022).
async function isAccountData(blob: Blob): Promise<boolean> {
  try {
    const content: unknown = JSON.parse(await blob.text());
    return isPlainObject(content) && typeof content.format === 'string';
  } catch {
    return false;
  }
}

export async function exportAccountData(
  client: ApiClient,
  userId: number,
  signal?: AbortSignal,
): Promise<AccountOutcome<AccountFile>> {
  const result = await client.download('POST', '/api/me/export', { asUser: userId, signal });
  if (!result.ok) return result;
  if (!(await isAccountData(result.blob))) {
    return { ok: false, failure: { kind: 'unexpected', status: result.status } };
  }
  return { ok: true, value: { blob: result.blob, filename: result.filename ?? NAMELESS_FILE } };
}

function messageOf(body: unknown): string | null {
  if (!isPlainObject(body)) return null;
  return typeof body.message === 'string' && body.message !== '' ? body.message : null;
}

export async function deleteAccount(
  client: ApiClient,
  userId: number,
): Promise<AccountOutcome<string | null>> {
  const result = await client.send('DELETE', '/api/me', undefined, { asUser: userId });
  return result.ok ? { ok: true, value: messageOf(result.body) } : result;
}
