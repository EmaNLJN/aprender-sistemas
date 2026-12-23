import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApiClient, type FetchLike } from '../../../shared/api/http';
import { createFakeFetch, type FakeReply } from '../../../shared/api/http/fake-fetch';
import { emptyAreas } from '../model/server-rows';
import type { ImportBody } from '../model/v1-import';
import { createSyncTransport, failureOfApi, type SyncEnvelope } from './sync-transport';

const COOKIES = 'XSRF-TOKEN=e2e-xsrf%3D';
const ENVELOPE: SyncEnvelope = {
  epoch: 1,
  sentAt: '2026-10-28T12:00:00.000Z',
  knownRevision: 0,
  knownContentVersion: null,
  format: 2,
  operations: [],
};
const PHOTO = {
  userId: 41,
  epoch: 1,
  revision: 3,
  resetAt: null,
  contentVersion: '0123456789abcdef0123456789abcdef',
  serverTime: '2026-10-28T12:00:00.000Z',
  full: true,
  ...emptyAreas(),
};

function transportWith(replies: readonly (FakeReply | 'network-error')[]) {
  const fake = createFakeFetch(replies);
  const client = createApiClient({
    fetch: fake.fetch,
    readCookies: () => COOKIES,
  });
  const transport = createSyncTransport({
    client,
    fetch: fake.fetch,
    readCookies: () => COOKIES,
  });
  return { transport, calls: fake.calls };
}

describe('readProgress', () => {
  it('asks with If-None-Match and reads a 304 as not modified', async () => {
    const { transport, calls } = transportWith([{ status: 304 }]);
    expect(await transport.readProgress('W/"u41.e1.r3.cx"', new AbortController().signal)).toEqual({
      kind: 'not-modified',
    });
    expect(calls[0]).toMatchObject({
      path: '/api/progress',
      method: 'GET',
      credentials: 'same-origin',
    });
    expect(calls[0].headers['if-none-match']).toBe('W/"u41.e1.r3.cx"');
    expect(calls[0].headers['x-taller-user']).toBeUndefined();
  });

  it('returns the photo with its validator', async () => {
    const { transport } = transportWith([
      { status: 200, json: PHOTO, headers: { ETag: 'W/"u41.e1.r3.cx"' } },
    ]);
    const outcome = await transport.readProgress(null, new AbortController().signal);
    expect(outcome).toMatchObject({
      kind: 'photo',
      etag: 'W/"u41.e1.r3.cx"',
      photo: { userId: 41, revision: 3 },
    });
  });

  it('reads a 401 as signed out and a failed fetch as offline', async () => {
    const signal = new AbortController().signal;
    expect(
      await transportWith([
        { status: 401, json: { message: 'm', code: 'unauthenticated' } },
      ]).transport.readProgress(null, signal),
    ).toEqual({ kind: 'failed', failure: { kind: 'signed-out' } });
    expect(await transportWith(['network-error']).transport.readProgress(null, signal)).toEqual({
      kind: 'failed',
      failure: { kind: 'offline' },
    });
  });
});

describe('a refused read, with the codes of the API', () => {
  const read = (status: number, code: string, headers?: Record<string, string>) =>
    transportWith([{ status, json: { message: 'm', code }, headers }]).transport.readProgress(
      null,
      new AbortController().signal,
    );

  it.each([
    [403, 'account_disabled', { kind: 'disabled' }],
    [403, 'email_unverified', { kind: 'error', retryAfterSeconds: null }],
    [403, 'forbidden', { kind: 'error', retryAfterSeconds: null }],
  ])('reads a %i %s as %o', async (status, code, failure) => {
    expect(await read(status, code)).toEqual({ kind: 'failed', failure });
  });

  it('keeps the Retry-After of a 503 without content and of the 429 of Nginx', async () => {
    expect(await read(503, 'content_not_imported', { 'Retry-After': '60' })).toEqual({
      kind: 'failed',
      failure: { kind: 'error', retryAfterSeconds: 60 },
    });
    expect(await read(429, 'too_many_requests', { 'Retry-After': '1' })).toEqual({
      kind: 'failed',
      failure: { kind: 'refused', message: 'm', retryAfterSeconds: 1 },
    });
  });
});

describe('sendBatch', () => {
  it('posts the envelope with the expected account and the CSRF token', async () => {
    const answer = {
      epoch: 1,
      revision: 1,
      serverTime: ENVELOPE.sentAt,
      contentVersion: PHOTO.contentVersion,
      results: [],
      changes: { full: true, ...emptyAreas() },
    };
    const { transport, calls } = transportWith([{ status: 200, json: answer }]);
    const outcome = await transport.sendBatch(ENVELOPE, 41);
    expect(outcome).toMatchObject({
      kind: 'answered',
      response: { revision: 1, full: true },
    });
    expect(calls[0]).toMatchObject({
      path: '/api/sync',
      method: 'POST',
      body: ENVELOPE,
    });
    expect(calls[0].headers['x-taller-user']).toBe('41');
    expect(calls[0].headers['x-xsrf-token']).toBe('e2e-xsrf=');
  });
});

const UNREADABLE = {
  kind: 'failed',
  failure: { kind: 'error', retryAfterSeconds: null },
} as const;

describe('an answer that cannot be read', () => {
  const signal = () => new AbortController().signal;

  it.each<[string, FakeReply]>([
    ['a page instead of JSON', { status: 200, text: '<html></html>' }],
    ['JSON that is not a photo', { status: 200, json: { userId: 41 } }],
    ['a refusal without its message', { status: 403, json: { code: 'account_disabled' } }],
    ['a 502 of Nginx', { status: 502, text: '<html></html>' }],
  ])('reads %s as an error of the server, not as a photo', async (_name, reply) => {
    expect(await transportWith([reply]).transport.readProgress(null, signal())).toEqual(UNREADABLE);
  });

  it.each<[string, FakeReply]>([
    ['a page instead of JSON', { status: 200, text: '<html></html>' }],
    ['a body without results', { status: 200, json: { epoch: 1 } }],
  ])('reads %s to a batch as an error', async (_name, reply) => {
    expect(await transportWith([reply]).transport.sendBatch(ENVELOPE, 41)).toEqual(UNREADABLE);
  });

  // A date in Retry-After is valid HTTP; the API never sends one, and it must not become NaN.
  it('ignores a Retry-After that is a date, on the read and on the batch', async () => {
    const reply = {
      status: 503,
      json: { message: 'm', code: 'content_not_imported' },
      headers: { 'Retry-After': 'Wed, 21 Oct 2026 07:28:00 GMT' },
    };
    expect(await transportWith([reply]).transport.readProgress(null, signal())).toEqual(UNREADABLE);
    expect(await transportWith([reply]).transport.sendBatch(ENVELOPE, 41)).toEqual(UNREADABLE);
  });
});

describe('importProgress', () => {
  const BODY = { format: 2, importId: 'i', epoch: 1 } as unknown as ImportBody;
  const REPORT = { written: { routeMarks: 1 }, omitted: [], replaced: [], conflicts: [] };
  const importing = (reply: FakeReply) => transportWith([reply]).transport.importProgress(BODY, 41);

  it('posts the copy with the expected account and the CSRF token', async () => {
    const { transport, calls } = transportWith([{ status: 201, json: { report: REPORT } }]);
    expect(await transport.importProgress(BODY, 41)).toEqual({
      kind: 'imported',
      report: REPORT,
      replayed: false,
    });
    expect(calls[0]).toMatchObject({
      path: '/api/progress/import',
      method: 'POST',
      credentials: 'same-origin',
      body: BODY,
    });
    expect(calls[0].headers['x-taller-user']).toBe('41');
    expect(calls[0].headers['x-xsrf-token']).toBe('e2e-xsrf=');
  });

  it('tells a 200 apart as a copy that was already imported', async () => {
    expect(await importing({ status: 200, json: { report: REPORT } })).toMatchObject({
      replayed: true,
    });
  });

  it.each<[string, unknown]>([
    ['no body', undefined],
    ['no report', {}],
    ['a report that is not an object', { report: 'ok' }],
    ['no written counts', { report: { ...REPORT, written: null } }],
    ['no omitted list', { report: { ...REPORT, omitted: {} } }],
    ['no replaced list', { report: { ...REPORT, replaced: undefined } }],
    ['no conflicts list', { report: { ...REPORT, conflicts: 0 } }],
  ])('does not take an answer with %s as imported', async (_name, json) => {
    expect(await importing({ status: 201, json })).toEqual(UNREADABLE);
  });

  it.each<[number, string, object]>([
    [409, 'import_needs_confirmation', { kind: 'needs-confirmation' }],
    [409, 'epoch_mismatch', { kind: 'epoch-mismatch' }],
    [403, 'account_disabled', { kind: 'disabled' }],
    [422, 'validation_failed', { kind: 'refused', message: 'm', retryAfterSeconds: null }],
    [500, 'server_error', { kind: 'error', retryAfterSeconds: null }],
  ])('reads a %i %s', async (status, code, failure) => {
    expect(await importing({ status, json: { message: 'm', code } })).toEqual({
      kind: 'failed',
      failure,
    });
  });

  it('reads the page of the 413 of Nginx as too large', async () => {
    expect(await importing({ status: 413, text: '<html></html>' })).toEqual({
      kind: 'failed',
      failure: { kind: 'too-large' },
    });
  });
});

describe('sendOnUnload', () => {
  it('sends with keepalive and does not wait for the answer', () => {
    const sent: RequestInit[] = [];
    const paths: string[] = [];
    const transport = createSyncTransport({
      client: createApiClient({
        fetch: async () => new Response(null, { status: 204 }),
        readCookies: () => COOKIES,
      }),
      fetch: async (input, init) => {
        paths.push(input);
        sent.push(init);
        return new Response(null, { status: 200 });
      },
      readCookies: () => COOKIES,
    });
    transport.sendOnUnload(ENVELOPE, 41);
    expect(paths).toEqual(['/api/sync']);
    expect(new Headers(sent[0].headers).get('Content-Type')).toBe('application/json');
    expect(new Headers(sent[0].headers).get('X-XSRF-TOKEN')).toBe('e2e-xsrf=');
    expect(sent[0]).toMatchObject({
      credentials: 'same-origin',
      method: 'POST',
      keepalive: true,
      body: JSON.stringify(ENVELOPE),
    });
    // The page is going away: a timeout would only cancel what keepalive is there to finish.
    expect(sent[0].signal).toBeUndefined();
    expect(new Headers(sent[0].headers).get('X-Taller-User')).toBe('41');
  });
});

function untilAborted(signal: AbortSignal | null | undefined): Promise<never> {
  return new Promise((_resolve, reject) => {
    const fail = () => reject(new DOMException('aborted', 'AbortError'));
    if (signal?.aborted) fail();
    signal?.addEventListener('abort', fail);
  });
}

const silent: FetchLike = (_input, init) => untilAborted(init.signal);

function transportOver(fetch: FetchLike) {
  const readCookies = () => COOKIES;
  return createSyncTransport({
    client: createApiClient({ fetch, readCookies }),
    fetch,
    readCookies,
  });
}

async function settledAfter<T>(pending: Promise<T>, milliseconds: number) {
  let outcome: T | 'still waiting' = 'still waiting';
  void pending.then((value) => (outcome = value));
  await vi.advanceTimersByTimeAsync(milliseconds);
  return outcome;
}

describe('a request that never answers', () => {
  const offline = { kind: 'failed', failure: { kind: 'offline' } };

  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('gives up on a batch after 60 s, as a network failure', async () => {
    const pending = transportOver(silent).sendBatch(ENVELOPE, 41);
    expect(await settledAfter(pending, 59_999)).toBe('still waiting');
    expect(await settledAfter(pending, 1)).toEqual(offline);
  });

  it('does not report the 419 it was recovering from as an answer', async () => {
    const expired = createFakeFetch([{ status: 419, json: { message: 'm', code: 'c' } }]);
    const fetch: FetchLike = (input, init) =>
      input === '/api/session' ? untilAborted(init.signal) : expired.fetch(input, init);
    const pending = transportOver(fetch).sendBatch(ENVELOPE, 41);
    expect(await settledAfter(pending, 60_000)).toEqual(offline);
  });

  it('gives an import 300 s, the time of a big upload', async () => {
    const body = { importId: 'i' } as unknown as ImportBody;
    const pending = transportOver(silent).importProgress(body, 41);
    expect(await settledAfter(pending, 299_999)).toBe('still waiting');
    expect(await settledAfter(pending, 1)).toEqual(offline);
  });

  it('gives up on a photo whose caller sets no limit', async () => {
    const pending = transportOver(silent).readProgress(null, new AbortController().signal);
    expect(await settledAfter(pending, 60_000)).toEqual(offline);
  });

  it('gives up on a photo whose body stops coming', async () => {
    const fetch: FetchLike = async (_input, init) =>
      ({
        status: 200,
        headers: new Headers(),
        text: () => untilAborted(init.signal),
      }) as unknown as Response;
    const pending = transportOver(fetch).readProgress(null, new AbortController().signal);
    expect(await settledAfter(pending, 60_000)).toEqual(offline);
  });

  it('still stops at once when the caller cancels the photo', async () => {
    const controller = new AbortController();
    const pending = transportOver(silent).readProgress(null, controller.signal);
    controller.abort();
    expect(await settledAfter(pending, 0)).toEqual(offline);
  });

  it('gives up at once on a photo that was already cancelled', async () => {
    const signals: (AbortSignal | null | undefined)[] = [];
    const fetch: FetchLike = (input, init) => {
      signals.push(init.signal);
      return silent(input, init);
    };
    const pending = transportOver(fetch).readProgress(null, AbortSignal.abort());
    expect(await settledAfter(pending, 0)).toEqual(offline);
    expect(signals.map((signal) => signal?.aborted)).toEqual([true]);
  });

  it('leaves no timer behind once answered', async () => {
    const answered = createFakeFetch([{ status: 401, json: { message: 'm', code: 'c' } }]);
    const transport = transportOver(answered.fetch);
    await transport.sendBatch(ENVELOPE, 41);
    await transport.readProgress(null, new AbortController().signal);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('a keepalive send that fails', () => {
  // Vitest fails the run on an unhandled rejection.
  it('is left to the next document, without an unhandled rejection', async () => {
    const transport = createSyncTransport({
      client: createApiClient({ fetch: createFakeFetch([]).fetch, readCookies: () => COOKIES }),
      fetch: () => Promise.reject(new TypeError('Failed to fetch')),
      readCookies: () => COOKIES,
    });
    expect(() => transport.sendOnUnload(ENVELOPE, 41)).not.toThrow();
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
});

describe('failureOfApi', () => {
  it.each([
    [{ kind: 'signed-out' } as const, { kind: 'signed-out' }],
    [{ kind: 'unexpected', status: 502 } as const, { kind: 'error', retryAfterSeconds: null }],
  ])('maps %o to %o', (failure, expected) => {
    expect(failureOfApi(failure)).toEqual(expected);
  });

  const response = (status: number, code: string) =>
    ({
      kind: 'response',
      status,
      code,
      message: 'm',
      fieldErrors: {},
      retryAfterSeconds: 7,
    }) as const;

  it.each([
    [{ kind: 'network' } as const, { kind: 'offline' }],
    [{ kind: 'account-changed', message: 'm' } as const, { kind: 'account-mismatch' }],
    [response(409, 'account_mismatch'), { kind: 'account-mismatch' }],
    [response(409, 'epoch_mismatch'), { kind: 'epoch-mismatch' }],
    [response(409, 'client_outdated'), { kind: 'outdated' }],
    [response(403, 'account_disabled'), { kind: 'disabled' }],
    [response(409, 'import_needs_confirmation'), { kind: 'needs-confirmation' }],
    [response(401, 'unauthenticated'), { kind: 'signed-out' }],
    [response(429, 'too_many_requests'), { kind: 'refused', message: 'm', retryAfterSeconds: 7 }],
    [response(503, 'content_not_imported'), { kind: 'error', retryAfterSeconds: 7 }],
    [response(422, 'validation_failed'), { kind: 'refused', message: 'm', retryAfterSeconds: 7 }],
    [response(500, 'server_error'), { kind: 'error', retryAfterSeconds: 7 }],
    [{ kind: 'unexpected', status: 413 } as const, { kind: 'too-large' }],
  ])('maps %o to %o (research-d1c.md, R10)', (failure, expected) => {
    expect(failureOfApi(failure)).toEqual(expected);
  });
});
