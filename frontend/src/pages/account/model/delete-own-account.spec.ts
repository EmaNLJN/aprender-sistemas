import { describe, expect, it, vi } from 'vitest';
import { createApiClient } from '../../../shared/api/http';
import { createFakeFetch, type FakeReply } from '../../../shared/api/http/fake-fetch';
import { deleteOwnAccount } from './delete-own-account';

const DELETED: FakeReply = {
  status: 202,
  json: { data: { status: 'deleting' }, message: 'Mensaje del servidor.' },
};

function dependencies(reply: FakeReply, forgetContentCopy: () => Promise<void>) {
  const fake = createFakeFetch([reply]);
  const client = createApiClient({ fetch: fake.fetch, readCookies: () => 'XSRF-TOKEN=abc' });
  const release = vi.fn();
  const holdSignIn = vi.fn(() => release);
  return { client, userId: 41, forgetContentCopy, holdSignIn, release, calls: fake.calls };
}

const REFUSED: FakeReply = {
  status: 409,
  json: { message: 'Tiene que quedar al menos un admin activo.', code: 'last_admin' },
};

describe('deleteOwnAccount', () => {
  it('forgets the copy of the content when the server accepts the deletion', async () => {
    const forget = vi.fn(async () => {});
    const outcome = await deleteOwnAccount(dependencies(DELETED, forget));
    expect(outcome).toMatchObject({ ok: true, message: 'Mensaje del servidor.' });
    expect(forget).toHaveBeenCalledOnce();
  });

  it('keeps the copy when the server refuses the deletion', async () => {
    const forget = vi.fn(async () => {});
    const outcome = await deleteOwnAccount(dependencies(REFUSED, forget));
    expect(outcome).toMatchObject({ ok: false, failure: { kind: 'response', status: 409 } });
    expect(forget).not.toHaveBeenCalled();
  });

  it('answers without waiting for the copy to be forgotten', async () => {
    const forget = () => new Promise<void>(() => {});
    const outcome = await deleteOwnAccount(dependencies(DELETED, forget));
    expect(outcome.ok).toBe(true);
  });

  it('takes a copy that cannot be forgotten as done', async () => {
    const forget = () => Promise.reject(new Error('the store failed'));
    const outcome = await deleteOwnAccount(dependencies(DELETED, forget));
    if (!outcome.ok) throw new Error('the deletion failed');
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
});
