import { describe, expect, it, vi } from 'vitest';
import { createApiClient, type ApiResult } from '../../../shared/api/http';
import { createFakeFetch, type FakeReply } from '../../../shared/api/http/fake-fetch';
import { deleteOwnAccount, type DeleteOwnAccountOutcome } from './delete-own-account';

const DELETED: FakeReply = {
  status: 202,
  json: { data: { status: 'deleting' }, message: 'Mensaje del servidor.' },
};

function dependencies(
  reply: FakeReply | 'network-error',
  forgetContentCopy: () => Promise<void>,
  ...then: (FakeReply | 'network-error')[]
) {
  const fake = createFakeFetch([reply, ...then]);
  const client = createApiClient({ fetch: fake.fetch, readCookies: () => 'XSRF-TOKEN=abc' });
  const release = vi.fn();
  const holdSignIn = vi.fn(() => release);
  return { client, userId: 41, forgetContentCopy, holdSignIn, release, calls: fake.calls };
}

const sessionOf = (id: number | null): FakeReply => ({
  status: 200,
  json: {
    user:
      id === null
        ? null
        : { id, name: 'Ana', email: 'ana@x.com', role: 'student', privacyAccepted: true },
    features: { passwordReset: false, registration: false },
    contentVersion: null,
    catalogs: [],
  },
});

const LOST: readonly (readonly [string, FakeReply | 'network-error'])[] = [
  ['the network fails', 'network-error'],
  ['the answer is not of the API', { status: 200, text: '<html>' }],
  ['the server fails', { status: 503, json: { message: 'Algo salió mal.', code: 'server_error' } }],
];

const REFUSED: FakeReply = {
  status: 409,
  json: { message: 'Tiene que quedar al menos un admin activo.', code: 'last_admin' },
};

describe('deleteOwnAccount', () => {
  it('forgets the copy of the content when the server accepts the deletion', async () => {
    const forget = vi.fn(async () => {});
    const outcome = await deleteOwnAccount(dependencies(DELETED, forget));
    expect(outcome).toMatchObject({ kind: 'deleted', message: 'Mensaje del servidor.' });
    expect(forget).toHaveBeenCalledOnce();
  });

  it('keeps the copy when the server refuses the deletion', async () => {
    const forget = vi.fn(async () => {});
    const outcome = await deleteOwnAccount(dependencies(REFUSED, forget));
    expect(outcome).toMatchObject({ kind: 'failed', failure: { status: 409 } });
    expect(forget).not.toHaveBeenCalled();
  });

  it('answers without waiting for the copy to be forgotten', async () => {
    const forget = () => new Promise<void>(() => {});
    const outcome = await deleteOwnAccount(dependencies(DELETED, forget));
    expect(outcome.kind).toBe('deleted');
  });

  it('takes a copy that cannot be forgotten as done', async () => {
    const forget = () => Promise.reject(new Error('the store failed'));
    const outcome = await deleteOwnAccount(dependencies(DELETED, forget));
    if (outcome.kind !== 'deleted') throw new Error('the deletion failed');
    await expect(outcome.copyForgotten).resolves.toBeUndefined();
  });

  it('holds the sign-in before the DELETE leaves, and keeps it held once accepted', async () => {
    const given = dependencies(DELETED, async () => {});
    given.holdSignIn.mockImplementation(() => {
      expect(given.calls).toHaveLength(0);
      return given.release;
    });
    await deleteOwnAccount(given);
    expect(given.holdSignIn).toHaveBeenCalledOnce();
    expect(given.release).not.toHaveBeenCalled();
  });

  it('releases the sign-in when the server refuses the deletion', async () => {
    const given = dependencies(REFUSED, async () => {});
    await deleteOwnAccount(given);
    expect(given.release).toHaveBeenCalledOnce();
  });

  describe.each(LOST)('when %s', (_, lost) => {
    it('takes the deletion as done when there is no account any more', async () => {
      const forget = vi.fn(async () => {});
      const given = dependencies(lost, forget, sessionOf(null));
      const outcome = await deleteOwnAccount(given);
      expect(outcome).toMatchObject({ kind: 'deleted', message: null });
      expect(given.calls.map((call) => `${call.method} ${call.path}`)).toEqual([
        'DELETE /api/me',
        'GET /api/session',
      ]);
      expect(forget).toHaveBeenCalledOnce();
      expect(given.release).not.toHaveBeenCalled();
    });

    it('keeps the failure when the same account is still there', async () => {
      const forget = vi.fn(async () => {});
      const given = dependencies(lost, forget, sessionOf(41));
      const outcome = await deleteOwnAccount(given);
      expect(outcome.kind).toBe('failed');
      expect(forget).not.toHaveBeenCalled();
      expect(given.release).toHaveBeenCalledOnce();
    });

    it.each([
      ['nobody answers', 'network-error' as const],
      ['another account answers', sessionOf(7)],
    ])('does not know what happened when %s', async (_name, session) => {
      const forget = vi.fn(async () => {});
      const given = dependencies(lost, forget, session);
      const outcome = await deleteOwnAccount(given);
      expect(outcome.kind).toBe('unknown');
      expect(forget).toHaveBeenCalledOnce();
      expect(given.release).not.toHaveBeenCalled();
    });
  });

  it('stops waiting for the session after 10 s, and says that it does not know', async () => {
    vi.useFakeTimers();
    try {
      const { client, ...rest } = dependencies('network-error', async () => {});
      const hanging = {
        ...client,
        get: (_path: string, options: { readonly signal?: AbortSignal } = {}) =>
          new Promise<ApiResult>((resolve) => {
            options.signal?.addEventListener('abort', () =>
              resolve({ ok: false, failure: { kind: 'network' } }),
            );
          }),
      };
      let outcome: DeleteOwnAccountOutcome | null = null;
      void deleteOwnAccount({ ...rest, client: hanging }).then((settled) => {
        outcome = settled;
      });
      await vi.advanceTimersByTimeAsync(9_999);
      expect(outcome).toBeNull();
      await vi.advanceTimersByTimeAsync(1);
      expect(outcome).toMatchObject({ kind: 'unknown' });
    } finally {
      vi.useRealTimers();
    }
  });
});
