import { describe, expect, it } from 'vitest';
import { createApiClient } from '../../../shared/api/http';
import { createFakeFetch, type FakeReply } from '../../../shared/api/http/fake-fetch';
import { invite, resendByEmail, sendPasswordReset } from './admin-endpoints';

const OLGA_ID = 1;

function clientWith(replies: readonly (FakeReply | 'network-error')[]) {
  const fake = createFakeFetch(replies);
  const client = createApiClient({ fetch: fake.fetch, readCookies: () => 'XSRF-TOKEN=abc' });
  return { client, calls: fake.calls };
}

describe('the requests with mail', () => {
  it('invites by mail when asked to', async () => {
    const { client, calls } = clientWith([{ status: 200, json: { data: [] } }]);
    await invite(client, OLGA_ID, ['ana@x.com'], 'student', 'email');
    expect(calls[0]?.body).toEqual({ emails: ['ana@x.com'], role: 'student', delivery: 'email' });
  });

  it('resends by mail and reads the answer without a link', async () => {
    const data = {
      id: 5,
      email: 'beto@x.com',
      role: 'student',
      delivery: 'email',
      expiresAt: '2026-10-12T12:00:00.000Z',
    };
    const { client, calls } = clientWith([{ status: 200, json: { data } }]);
    expect(await resendByEmail(client, OLGA_ID, 5)).toEqual({
      ok: true,
      value: { email: 'beto@x.com', expiresAt: '2026-10-12T12:00:00.000Z' },
    });
    expect(calls[0]).toMatchObject({
      method: 'POST',
      path: '/api/admin/invitations/5/resend',
      body: { delivery: 'email' },
    });
    expect(calls[0]?.headers['x-taller-user']).toBe('1');
  });

  it('passes the 429 of the cap with its Retry-After', async () => {
    const { client } = clientWith([
      {
        status: 429,
        headers: { 'Retry-After': '3600' },
        json: {
          message: 'Demasiados intentos. Esperá un momento antes de volver a probar.',
          code: 'too_many_requests',
        },
      },
    ]);
    expect(await resendByEmail(client, OLGA_ID, 5)).toMatchObject({
      ok: false,
      failure: { kind: 'response', status: 429, retryAfterSeconds: 3600 },
    });
  });

  it('asks for a reset link without a body and accepts the 202 without a body', async () => {
    const { client, calls } = clientWith([{ status: 202 }]);
    expect(await sendPasswordReset(client, OLGA_ID, 12)).toEqual({ ok: true, value: true });
    expect(calls[0]).toMatchObject({
      method: 'POST',
      path: '/api/admin/users/12/password-reset',
      body: undefined,
    });
    expect(calls[0]?.headers['x-taller-user']).toBe('1');
  });
});
