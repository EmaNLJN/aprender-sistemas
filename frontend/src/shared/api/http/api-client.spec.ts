import { describe, expect, it } from 'vitest';
import { createApiClient, type ApiMethod, type FetchLike } from './api-client';
import { apiErrorBodyFactory } from './api-error.factory';
import { createFakeFetch, cutBody, type FakeReply } from './fake-fetch';

const CSRF_EXPIRED: FakeReply = {
  status: 419,
  json: { message: 'La página venció: recargala e intentá de nuevo.', code: 'csrf_token_mismatch' },
};
const TOO_MANY = {
  message: 'Demasiados intentos. Esperá un momento antes de volver a probar.',
  code: 'too_many_requests',
};

function sessionOf(id: number | null): FakeReply {
  const user =
    id === null
      ? null
      : { id, name: 'Ana Pérez', email: 'ana@x.com', role: 'student', privacyAccepted: true };
  return { status: 200, json: { user } };
}

function clientWith(replies: readonly (FakeReply | 'network-error')[], cookies = 'XSRF-TOKEN=abc') {
  const fake = createFakeFetch(replies);
  let cookieHeader = cookies;
  const client = createApiClient({ fetch: fake.fetch, readCookies: () => cookieHeader });
  return {
    client,
    calls: fake.calls,
    setCookies(value: string) {
      cookieHeader = value;
    },
  };
}

describe('the API client', () => {
  it('sends a GET to the same origin with the cookies and without CSRF or account headers', async () => {
    const { client, calls } = clientWith([{ status: 200, json: { user: null } }]);
    await client.get('/api/session');
    expect(calls).toHaveLength(1);
    expect(calls[0]?.path).toBe('/api/session');
    expect(calls[0]?.method).toBe('GET');
    expect(calls[0]?.credentials).toBe('same-origin');
    expect(calls[0]?.headers).toEqual({ accept: 'application/json' });
  });

  it('copies the XSRF-TOKEN cookie into X-XSRF-TOKEN, decoded and read on each request', async () => {
    const { client, calls, setCookies } = clientWith(
      [{ status: 204 }],
      'theme=dark; XSRF-TOKEN=eyJpdiI6%3D%3D',
    );
    await client.send('POST', '/api/auth/login', {});
    setCookies('XSRF-TOKEN=second%3D');
    await client.send('POST', '/api/auth/login', {});
    expect(calls.map((call) => call.headers['x-xsrf-token'])).toEqual(['eyJpdiI6==', 'second=']);
  });

  it('names the account in X-Taller-User only when the request asks for it', async () => {
    const { client, calls } = clientWith([{ status: 204 }]);
    await client.send('POST', '/api/auth/logout', undefined, { asUser: 41 });
    await client.send('POST', '/api/auth/login', { email: 'ana@x.com' });
    expect(calls[0]?.headers['x-taller-user']).toBe('41');
    expect(calls[1]?.headers['x-taller-user']).toBeUndefined();
    expect(calls[1]?.headers['content-type']).toBe('application/json');
    expect(calls[1]?.body).toEqual({ email: 'ana@x.com' });
  });

  it('returns the parsed body of a 2xx and null for a 204', async () => {
    const { client } = clientWith([{ status: 200, json: { data: { id: 41 } } }, { status: 204 }]);
    expect(await client.send('POST', '/api/auth/login', {})).toEqual({
      ok: true,
      status: 200,
      body: { data: { id: 41 } },
    });
    expect(await client.send('POST', '/api/auth/logout', undefined)).toEqual({
      ok: true,
      status: 204,
      body: null,
    });
  });

  it('turns a {message, code} body into a response failure with every message of each field', async () => {
    const body = apiErrorBodyFactory.build({
      errors: {
        password: ['No puede contener tu nombre.', 'Es una contraseña muy usada: elegí otra.'],
      },
    });
    const { client } = clientWith([{ status: 422, json: body }]);
    expect(await client.send('POST', '/api/auth/invitations/accept', {})).toEqual({
      ok: false,
      failure: {
        kind: 'response',
        status: 422,
        code: 'validation_failed',
        message: 'Hay datos que corregir.',
        fieldErrors: {
          password: ['No puede contener tu nombre.', 'Es una contraseña muy usada: elegí otra.'],
        },
        retryAfterSeconds: null,
      },
    });
  });

  it('reads Retry-After in seconds and ignores a date', async () => {
    const { client } = clientWith([
      { status: 429, json: TOO_MANY, headers: { 'Retry-After': '120' } },
      { status: 429, json: TOO_MANY, headers: { 'Retry-After': 'Wed, 21 Oct 2026 07:28:00 GMT' } },
    ]);
    expect(await client.send('POST', '/api/auth/login', {})).toMatchObject({
      ok: false,
      failure: { kind: 'response', status: 429, retryAfterSeconds: 120 },
    });
    expect(await client.send('POST', '/api/auth/login', {})).toMatchObject({
      ok: false,
      failure: { kind: 'response', status: 429, retryAfterSeconds: null },
    });
  });

  it('reports a body that is not JSON, or an error without {message, code}, as unexpected', async () => {
    const { client } = clientWith([
      { status: 502, text: '<html>Bad Gateway</html>' },
      { status: 200, text: 'not json' },
      { status: 500, json: { error: 'boom' } },
    ]);
    expect(await client.send('POST', '/api/auth/login', {})).toEqual({
      ok: false,
      failure: { kind: 'unexpected', status: 502 },
    });
    expect(await client.get('/api/session')).toEqual({
      ok: false,
      failure: { kind: 'unexpected', status: 200 },
    });
    expect(await client.get('/api/session')).toEqual({
      ok: false,
      failure: { kind: 'unexpected', status: 500 },
    });
  });

  it('reports a rejected fetch as a network failure', async () => {
    const { client } = clientWith(['network-error']);
    expect(await client.get('/api/session')).toEqual({ ok: false, failure: { kind: 'network' } });
  });

  describe('the request headers', () => {
    it.each<ApiMethod>(['POST', 'PUT', 'PATCH', 'DELETE'])(
      'sends the JSON, CSRF and account headers on a %s',
      async (method) => {
        const { client, calls } = clientWith([{ status: 204 }], 'XSRF-TOKEN=abc');
        await client.send(method, '/api/me', { name: 'Ana' }, { asUser: 41 });
        expect(calls[0]?.method).toBe(method);
        expect(calls[0]?.headers).toEqual({
          accept: 'application/json',
          'content-type': 'application/json',
          'x-xsrf-token': 'abc',
          'x-taller-user': '41',
        });
      },
    );

    it('does not send X-Taller-User on a GET even when it receives an account', async () => {
      const { client, calls } = clientWith([{ status: 200, json: { user: null } }]);
      await client.get('/api/session', { asUser: 41 });
      expect(calls[0]?.headers).toEqual({ accept: 'application/json' });
    });
  });

  describe('the abort signal', () => {
    const abortableFetch: FetchLike = (_path, init) =>
      new Promise((_resolve, reject) => {
        init.signal?.addEventListener('abort', () =>
          reject(new DOMException('aborted', 'AbortError')),
        );
      });

    it('reaches fetch, so an aborted GET is a network failure', async () => {
      const client = createApiClient({ fetch: abortableFetch, readCookies: () => '' });
      const controller = new AbortController();
      const pending = client.get('/api/session', { signal: controller.signal });
      controller.abort();
      expect(await pending).toEqual({ ok: false, failure: { kind: 'network' } });
    });

    it('reaches fetch, so an aborted send is a network failure', async () => {
      const client = createApiClient({ fetch: abortableFetch, readCookies: () => '' });
      const controller = new AbortController();
      const pending = client.send('POST', '/api/auth/login', {}, { signal: controller.signal });
      controller.abort();
      expect(await pending).toEqual({ ok: false, failure: { kind: 'network' } });
    });
  });

  describe('a 419', () => {
    it('renews the session and repeats an anonymous request once', async () => {
      const { client, calls } = clientWith([
        CSRF_EXPIRED,
        sessionOf(null),
        { status: 200, json: { data: {} } },
      ]);
      const result = await client.send('POST', '/api/auth/login', {});
      expect(calls.map((call) => `${call.method} ${call.path}`)).toEqual([
        'POST /api/auth/login',
        'GET /api/session',
        'POST /api/auth/login',
      ]);
      expect(result.ok).toBe(true);
    });

    it('repeats a request of the same account once', async () => {
      const { client, calls } = clientWith([CSRF_EXPIRED, sessionOf(41), { status: 204 }]);
      expect((await client.send('POST', '/api/me/privacy', {}, { asUser: 41 })).ok).toBe(true);
      expect(calls).toHaveLength(3);
    });

    it('does not repeat when the session has no account any more', async () => {
      const { client, calls } = clientWith([CSRF_EXPIRED, sessionOf(null)]);
      expect(await client.send('POST', '/api/me/privacy', {}, { asUser: 41 })).toEqual({
        ok: false,
        failure: { kind: 'signed-out' },
      });
      expect(calls).toHaveLength(2);
    });

    it('does not repeat when the session is another account, and keeps the message of the server', async () => {
      const { client, calls } = clientWith([CSRF_EXPIRED, sessionOf(7)]);
      expect(await client.send('POST', '/api/me/privacy', {}, { asUser: 41 })).toEqual({
        ok: false,
        failure: {
          kind: 'account-changed',
          message: 'La página venció: recargala e intentá de nuevo.',
        },
      });
      expect(calls).toHaveLength(2);
    });

    it('repeats at most once', async () => {
      const { client, calls } = clientWith([CSRF_EXPIRED, sessionOf(null), CSRF_EXPIRED]);
      expect(await client.send('POST', '/api/auth/login', {})).toMatchObject({
        ok: false,
        failure: { kind: 'response', status: 419 },
      });
      expect(calls).toHaveLength(3);
    });

    it('returns the 419 when the renewal itself fails', async () => {
      const { client, calls } = clientWith([CSRF_EXPIRED, 'network-error']);
      expect(await client.send('POST', '/api/me/privacy', {}, { asUser: 41 })).toMatchObject({
        ok: false,
        failure: { kind: 'response', status: 419 },
      });
      expect(calls).toHaveLength(2);
    });
    it('repeats an anonymous request even when the renewed session has an account', async () => {
      const { client, calls } = clientWith([CSRF_EXPIRED, sessionOf(7), { status: 204 }]);
      expect((await client.send('POST', '/api/auth/login', {})).ok).toBe(true);
      expect(calls).toHaveLength(3);
    });

    it('sends the cookie renewed by the session request when it repeats', async () => {
      const fake = createFakeFetch([CSRF_EXPIRED, sessionOf(null), { status: 204 }]);
      let cookieHeader = 'XSRF-TOKEN=stale';
      const renewing: FetchLike = (path, init) => {
        if (path === '/api/session') cookieHeader = 'XSRF-TOKEN=renewed%3D';
        return fake.fetch(path, init);
      };
      const client = createApiClient({ fetch: renewing, readCookies: () => cookieHeader });
      await client.send('POST', '/api/auth/login', {});
      expect(fake.calls[0]?.headers['x-xsrf-token']).toBe('stale');
      expect(fake.calls[2]?.headers['x-xsrf-token']).toBe('renewed=');
    });

    it('does not renew the session after a 401', async () => {
      const { client, calls } = clientWith([
        { status: 401, json: { message: 'Tenés que ingresar.', code: 'unauthenticated' } },
      ]);
      await client.send('POST', '/api/me/privacy', {}, { asUser: 41 });
      expect(calls).toHaveLength(1);
    });

    it('does not renew the session after a 409 account_mismatch', async () => {
      const { client, calls } = clientWith([
        { status: 409, json: { message: 'Cambió la cuenta.', code: 'account_mismatch' } },
      ]);
      await client.send('POST', '/api/me/privacy', {}, { asUser: 41 });
      expect(calls).toHaveLength(1);
    });

    it('lets the renewal be aborted with the signal of the caller', async () => {
      const seen: (AbortSignal | null | undefined)[] = [];
      const fake = createFakeFetch([CSRF_EXPIRED, sessionOf(null), { status: 204 }]);
      const spying: FetchLike = (path, init) => {
        seen.push(init.signal);
        return fake.fetch(path, init);
      };
      const client = createApiClient({ fetch: spying, readCookies: () => '' });
      const controller = new AbortController();
      await client.send('POST', '/api/auth/login', {}, { signal: controller.signal });
      expect(seen).toEqual([controller.signal, controller.signal, controller.signal]);
    });
  });

  it('reports a status without a body, such as a 304, as unexpected', async () => {
    const { client } = clientWith([{ status: 304 }]);
    expect(await client.get('/api/curriculum')).toEqual({
      ok: false,
      failure: { kind: 'unexpected', status: 304 },
    });
  });

  it('lets a body that cannot be serialized propagate instead of reporting a network failure', async () => {
    const { client, calls } = clientWith([{ status: 204 }]);
    await expect(client.send('POST', '/api/auth/login', { id: 1n })).rejects.toThrow(TypeError);
    expect(calls).toHaveLength(0);
  });

  describe('download', () => {
    const FILE = '{\n  "format": "taller-export-2",\n  "account": {"name": "Ana Pérez"}\n}\n';
    const ATTACHMENT = {
      'Content-Type': 'application/json',
      'Content-Disposition': 'attachment; filename="taller-41-20261028.json"',
    };

    it('keeps the bytes of the body and the name of the attachment, with the headers of send', async () => {
      const { client, calls } = clientWith(
        [{ status: 200, text: FILE, headers: ATTACHMENT }],
        'XSRF-TOKEN=abc%3D',
      );
      const result = await client.download('POST', '/api/me/export', { asUser: 41 });
      if (!result.ok) throw new Error('the download failed');
      expect(result.filename).toBe('taller-41-20261028.json');
      expect(new Uint8Array(await result.blob.arrayBuffer())).toEqual(
        new TextEncoder().encode(FILE),
      );
      expect(calls[0]).toMatchObject({
        method: 'POST',
        path: '/api/me/export',
        credentials: 'same-origin',
        body: undefined,
      });
      expect(calls[0]?.headers['x-xsrf-token']).toBe('abc=');
      expect(calls[0]?.headers['x-taller-user']).toBe('41');
    });

    it('gives the failure of the API when the answer is an error', async () => {
      const body = apiErrorBodyFactory.build({
        message: 'Confirmá tu contraseña para continuar.',
        code: 'password_confirmation_required',
      });
      const { client } = clientWith([{ status: 423, json: body }]);
      expect(await client.download('POST', '/api/me/export', { asUser: 41 })).toEqual({
        ok: false,
        failure: {
          kind: 'response',
          status: 423,
          code: 'password_confirmation_required',
          message: 'Confirmá tu contraseña para continuar.',
          fieldErrors: {},
          retryAfterSeconds: null,
        },
      });
    });

    it('reads Retry-After of the fourth download of the day', async () => {
      const { client } = clientWith([
        { status: 429, json: TOO_MANY, headers: { 'Retry-After': '30000' } },
      ]);
      const result = await client.download('POST', '/api/me/export', { asUser: 41 });
      expect(result).toMatchObject({ ok: false, failure: { retryAfterSeconds: 30000 } });
    });

    it('gives a network failure when the body is cut halfway', async () => {
      const { client } = clientWith([
        { status: 200, headers: ATTACHMENT, body: cutBody('{\n  "format"') },
      ]);
      expect(await client.download('POST', '/api/me/export', { asUser: 41 })).toEqual({
        ok: false,
        failure: { kind: 'network' },
      });
    });

    it('renews the session after a 419 and downloads once more with the same account', async () => {
      const { client, calls } = clientWith([
        CSRF_EXPIRED,
        sessionOf(41),
        { status: 200, text: FILE, headers: ATTACHMENT },
      ]);
      const result = await client.download('POST', '/api/me/export', { asUser: 41 });
      expect(result.ok).toBe(true);
      expect(calls.map((call) => call.path)).toEqual([
        '/api/me/export',
        '/api/session',
        '/api/me/export',
      ]);
    });

    it('retries a download with the token of the renewed session', async () => {
      const fake = createFakeFetch([
        CSRF_EXPIRED,
        sessionOf(41),
        { status: 200, text: FILE, headers: ATTACHMENT },
      ]);
      let cookies = 'XSRF-TOKEN=stale';
      const client = createApiClient({
        fetch: (path, init) => {
          if (path === '/api/session') cookies = 'XSRF-TOKEN=fresh';
          return fake.fetch(path, init);
        },
        readCookies: () => cookies,
      });
      const result = await client.download('POST', '/api/me/export', { asUser: 41 });
      expect(result).toMatchObject({ ok: true, status: 200 });
      expect(fake.calls[2]?.headers['x-xsrf-token']).toBe('fresh');
    });

    it('gives signed-out when the renewed session has no account', async () => {
      const { client } = clientWith([CSRF_EXPIRED, sessionOf(null)]);
      expect(await client.download('POST', '/api/me/export', { asUser: 41 })).toEqual({
        ok: false,
        failure: { kind: 'signed-out' },
      });
    });

    it('sends the signal of the caller, to cancel the download', async () => {
      const controller = new AbortController();
      let sent: AbortSignal | null | undefined;
      const client = createApiClient({
        fetch: (_path, init) => {
          sent = init.signal;
          return Promise.resolve(new Response(FILE, { headers: ATTACHMENT }));
        },
        readCookies: () => '',
      });
      await client.download('POST', '/api/me/export', { signal: controller.signal });
      expect(sent).toBe(controller.signal);
    });

    it('does not download again when the renewed session is another account', async () => {
      const { client, calls } = clientWith([CSRF_EXPIRED, sessionOf(7)]);
      expect(await client.download('POST', '/api/me/export', { asUser: 41 })).toEqual({
        ok: false,
        failure: {
          kind: 'account-changed',
          message: 'La página venció: recargala e intentá de nuevo.',
        },
      });
      expect(calls).toHaveLength(2);
    });
  });
});
