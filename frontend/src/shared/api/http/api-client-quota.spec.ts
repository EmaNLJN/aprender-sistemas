import { describe, expect, it } from 'vitest';
import { createApiClient } from './api-client';
import { createFakeFetch } from './fake-fetch';

const ACTIVE = {
  message: 'Ya tenés una ejecución en curso: esperá a que termine.',
  code: 'quota_exceeded',
  quota: 'active',
};

describe('the quota of a rejected run (A4)', () => {
  it('keeps the quota that a quota_exceeded error names', async () => {
    const { fetch } = createFakeFetch([
      { status: 429, json: ACTIVE, headers: { 'Retry-After': '3' } },
    ]);
    const client = createApiClient({ fetch, readCookies: () => 'XSRF-TOKEN=abc' });

    const result = await client.send('POST', '/api/runs', {}, { asUser: 41 });

    expect(result).toEqual({
      ok: false,
      failure: {
        kind: 'response',
        status: 429,
        code: 'quota_exceeded',
        message: ACTIVE.message,
        fieldErrors: {},
        retryAfterSeconds: 3,
        quota: 'active',
      },
    });
  });

  it('leaves the quota out when the body does not name one', async () => {
    const { fetch } = createFakeFetch([
      {
        status: 503,
        json: {
          message: 'El taller está ocupado ahora mismo: reintentá en unos segundos.',
          code: 'queue_full',
        },
        headers: { 'Retry-After': '10' },
      },
    ]);
    const client = createApiClient({ fetch, readCookies: () => '' });

    const result = await client.send('POST', '/api/runs', {});

    expect(result.ok ? null : result.failure).not.toHaveProperty('quota');
  });
});
