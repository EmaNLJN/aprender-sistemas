import { describe, expect, it, vi } from 'vitest';
import { createApiClient } from '../../../shared/api/http';
import { createFakeFetch, type FakeReply } from '../../../shared/api/http/fake-fetch';
import { signOut, type SignOutChoice, type SignOutProgress } from './sign-out';

function clientWith(replies: readonly (FakeReply | 'network-error')[]) {
  const fake = createFakeFetch(replies);
  return {
    client: createApiClient({ fetch: fake.fetch, readCookies: () => 'XSRF-TOKEN=abc' }),
    calls: fake.calls,
  };
}

describe('signOut', () => {
  it('sends the logout with X-Taller-User and is done with a 204', async () => {
    const forgetContentCopy = vi.fn(async () => {});
    const { client, calls } = clientWith([{ status: 204 }]);
    expect(await signOut({ client, userId: 41, forgetContentCopy })).toEqual({
      kind: 'signed-out',
    });
    expect(calls[0]?.path).toBe('/api/auth/logout');
    expect(calls[0]?.headers['x-taller-user']).toBe('41');
  });

  it('is done too when there was no session any more', async () => {
    const forgetContentCopy = vi.fn(async () => {});
    const { client } = clientWith([
      { status: 401, json: { message: 'Iniciá sesión para continuar.', code: 'unauthenticated' } },
    ]);
    expect(await signOut({ client, userId: 41, forgetContentCopy })).toEqual({
      kind: 'signed-out',
    });
  });

  it('is done when the account was disabled meanwhile, so the reload goes back to the access', async () => {
    const forgetContentCopy = vi.fn(async () => {});
    const { client } = clientWith([
      {
        status: 403,
        json: {
          message: 'Tu cuenta está deshabilitada. Consultá con quien administra el taller.',
          code: 'account_disabled',
        },
      },
    ]);
    expect(await signOut({ client, userId: 41, forgetContentCopy })).toEqual({
      kind: 'signed-out',
    });
  });

  it('fails with the network and with another account', async () => {
    const forgetContentCopy = vi.fn(async () => {});
    const mismatch = {
      message: 'La sesión cambió de cuenta: recargá la página.',
      code: 'account_mismatch',
    };
    const { client } = clientWith(['network-error', { status: 409, json: mismatch }]);
    expect(await signOut({ client, userId: 41, forgetContentCopy })).toEqual({
      kind: 'failed',
      failure: { kind: 'network' },
    });
    expect(await signOut({ client, userId: 41, forgetContentCopy })).toMatchObject({
      kind: 'failed',
      failure: { kind: 'response', status: 409, code: 'account_mismatch' },
    });
  });

  it('forgets the copy of the content before it is done', async () => {
    const { client } = clientWith([{ status: 204 }]);
    const events: string[] = [];
    const forgetContentCopy = vi.fn(async () => {
      events.push('forget the copy');
    });
    const outcome = await signOut({ client, userId: 41, forgetContentCopy });
    events.push(outcome.kind);
    expect(events).toEqual(['forget the copy', 'signed-out']);
  });

  it('keeps the copy when the sign-out fails', async () => {
    const { client } = clientWith(['network-error']);
    const forgetContentCopy = vi.fn(async () => {});
    await signOut({ client, userId: 41, forgetContentCopy });
    expect(forgetContentCopy).not.toHaveBeenCalled();
  });
});

function progressThat(left: number, events: string[] = []) {
  const progress: SignOutProgress = {
    flushNow: async () => {
      events.push('flush');
      return left === 0
        ? { kind: 'sent' }
        : { kind: 'left', count: left, reason: 'offline', keepable: false };
    },
    afterSignOut: (choice: SignOutChoice) => events.push(`after ${choice}`),
    forgetAccount: () => undefined,
  };
  return { progress, events };
}

const forget = async (): Promise<void> => {};

describe('signOut with the progress of the account', () => {
  it('sends the queue before the logout and, with nothing left, keeps only what was written since', async () => {
    const events: string[] = [];
    const client = createApiClient({
      fetch: async () => {
        events.push('logout');
        return new Response(null, { status: 204 });
      },
      readCookies: () => 'XSRF-TOKEN=abc',
    });
    const { progress } = progressThat(0, events);
    const forgetContentCopy = async (): Promise<void> => {
      events.push('forget the copy');
    };
    expect(await signOut({ client, userId: 41, forgetContentCopy, progress })).toEqual({
      kind: 'signed-out',
    });
    expect(events).toEqual(['flush', 'logout', 'after keep', 'forget the copy']);
  });

  it('keeps what was left when no screen asks', async () => {
    const { client } = clientWith([{ status: 204 }]);
    const { progress, events } = progressThat(3);
    await signOut({ client, userId: 41, forgetContentCopy: forget, progress });
    expect(events).toEqual(['flush', 'after keep']);
  });

  it.each(['keep', 'discard'] as const)(
    'applies «%s» when the screen answers it',
    async (answer) => {
      const { client, calls } = clientWith([{ status: 204 }]);
      const { progress, events } = progressThat(2);
      const choose = async () => answer;
      await signOut({ client, userId: 41, forgetContentCopy: forget, progress, choose });
      expect(calls.map((call) => call.path)).toEqual(['/api/auth/logout']);
      expect(events).toEqual(['flush', `after ${answer}`]);
    },
  );

  it('closes nothing when the screen answers «stay»', async () => {
    const { client, calls } = clientWith([{ status: 204 }]);
    const { progress, events } = progressThat(2);
    const asked: unknown[] = [];
    const choose = async (left: { count: number; reason: string }) => {
      asked.push(left);
      return 'stay' as const;
    };
    const forgetContentCopy = vi.fn(forget);
    expect(await signOut({ client, userId: 41, forgetContentCopy, progress, choose })).toEqual({
      kind: 'stayed',
    });
    expect(asked).toEqual([{ count: 2, reason: 'offline', keepable: false }]);
    expect(calls).toEqual([]);
    expect(events).toEqual(['flush']);
    expect(forgetContentCopy).not.toHaveBeenCalled();
  });

  it('asks nothing when everything was sent', async () => {
    const { client } = clientWith([{ status: 204 }]);
    const { progress } = progressThat(0);
    const choose = vi.fn(async () => 'stay' as const);
    await signOut({ client, userId: 41, forgetContentCopy: forget, progress, choose });
    expect(choose).not.toHaveBeenCalled();
  });

  it('tells the screen when it sends the queue and when it signs out (F13 FR-030)', async () => {
    const { client } = clientWith([{ status: 204 }]);
    const { progress, events } = progressThat(0);
    const onPhase = (phase: string) => events.push(`phase ${phase}`);
    await signOut({ client, userId: 41, forgetContentCopy: forget, progress, onPhase });
    expect(events).toEqual(['phase sending', 'flush', 'phase leaving', 'after keep']);
  });

  it('applies the choice too when there was no session any more', async () => {
    const { client } = clientWith([
      { status: 401, json: { message: 'Iniciá sesión para continuar.', code: 'unauthenticated' } },
    ]);
    const { progress, events } = progressThat(1);
    await signOut({ client, userId: 41, forgetContentCopy: forget, progress });
    expect(events).toEqual(['flush', 'after keep']);
  });

  const anotherAccount = {
    status: 409,
    json: { message: 'La sesión cambió de cuenta: recargá la página.', code: 'account_mismatch' },
  };

  it.each([
    ['discard', ['flush', 'after discard']],
    ['keep', ['flush']],
  ] as const)(
    'with another account in the session, «%s» still fails and applies only a discard',
    async (answer, done) => {
      const { client } = clientWith([anotherAccount]);
      const { progress, events } = progressThat(2);
      const choose = async () => answer;
      const forgetContentCopy = vi.fn(forget);
      const outcome = await signOut({
        client,
        userId: 41,
        forgetContentCopy,
        progress,
        choose,
      });
      expect(outcome).toMatchObject({ kind: 'failed', failure: { code: 'account_mismatch' } });
      expect(events).toEqual(done);
      expect(forgetContentCopy).not.toHaveBeenCalled();
    },
  );

  it('applies a discard too when renewing the token finds the other account', async () => {
    const { client } = clientWith([
      { status: 419, json: { message: 'La página venció.', code: 'csrf_token_mismatch' } },
      { status: 200, json: { user: { id: 52 } } },
    ]);
    const { progress, events } = progressThat(2);
    const choose = async () => 'discard' as const;
    const outcome = await signOut({
      client,
      userId: 41,
      forgetContentCopy: forget,
      progress,
      choose,
    });
    expect(outcome).toMatchObject({ kind: 'failed', failure: { kind: 'account-changed' } });
    expect(events).toEqual(['flush', 'after discard']);
  });

  it('keeps what was to be discarded when the sign-out fails for another reason', async () => {
    const { client } = clientWith([
      { status: 500, json: { message: 'Falló.', code: 'server_error' } },
    ]);
    const { progress, events } = progressThat(2);
    const choose = async () => 'discard' as const;
    await signOut({ client, userId: 41, forgetContentCopy: forget, progress, choose });
    expect(events).toEqual(['flush']);
  });

  it('discards nothing when the sign-out fails', async () => {
    const { client } = clientWith(['network-error']);
    const { progress, events } = progressThat(0);
    const outcome = await signOut({ client, userId: 41, forgetContentCopy: forget, progress });
    expect(outcome.kind).toBe('failed');
    expect(events).toEqual(['flush']);
  });
});
