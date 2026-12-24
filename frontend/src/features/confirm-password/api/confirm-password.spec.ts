import { describe, expect, it } from 'vitest';
import { createApiClient, type ApiFailure } from '../../../shared/api/http';
import { apiErrorBodyFactory } from '../../../shared/api/http/api-error.factory';
import { createFakeFetch, type FakeReply } from '../../../shared/api/http/fake-fetch';
import { isWrongPassword } from '../model/wrong-password';
import { confirmPassword } from './confirm-password';

function clientWith(replies: readonly FakeReply[]) {
  const fake = createFakeFetch(replies);
  const client = createApiClient({ fetch: fake.fetch, readCookies: () => 'XSRF-TOKEN=abc' });
  return { client, calls: fake.calls };
}

function response(status: number, code: string, message: string): ApiFailure {
  return { kind: 'response', status, code, message, fieldErrors: {}, retryAfterSeconds: null };
}

describe('confirmPassword', () => {
  it('sends the password with X-Taller-User and the CSRF token, and accepts the 201', async () => {
    const { client, calls } = clientWith([{ status: 201, json: {} }]);
    expect(await confirmPassword(client, 41, 'una frase larga')).toEqual({ ok: true, value: true });
    expect(calls[0]).toMatchObject({
      method: 'POST',
      path: '/api/auth/confirm-password',
      body: { password: 'una frase larga' },
    });
    expect(calls[0]?.headers['x-taller-user']).toBe('41');
    expect(calls[0]?.headers['x-xsrf-token']).toBe('abc');
  });

  it('gives back the failure of a refused password', async () => {
    const body = apiErrorBodyFactory.build({
      message: 'El email o la contraseña no son correctos.',
      code: 'auth_failed',
    });
    const { client } = clientWith([{ status: 422, json: body }]);
    expect(await confirmPassword(client, 41, 'otra')).toMatchObject({
      ok: false,
      failure: { kind: 'response', status: 422, code: 'auth_failed' },
    });
  });
});

describe('isWrongPassword', () => {
  it('recognizes the 422 auth_failed of a confirmation', () => {
    const failure = response(422, 'auth_failed', 'El email o la contraseña no son correctos.');
    expect(isWrongPassword(failure)).toBe(true);
  });

  it('does not take any other failure for a wrong password', () => {
    const invalid = response(422, 'validation_failed', 'Hay datos que corregir.');
    const unconfirmed = response(
      423,
      'password_confirmation_required',
      'Confirmá tu contraseña para continuar.',
    );
    expect(isWrongPassword(invalid)).toBe(false);
    expect(isWrongPassword(unconfirmed)).toBe(false);
    expect(isWrongPassword({ kind: 'network' })).toBe(false);
  });
});
