import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PublishedUser, SessionOutcome, SessionSnapshot } from '../../entities/session';
import type { AccessToken, RequestSignIn } from '../../features/sign-in';
import { createAttemptBudget } from './attempt-budget';
import { createSessionReader } from './session-reader';

const ANA: PublishedUser = {
  id: 41,
  name: 'Ana Pérez',
  email: 'ana@x.com',
  role: 'student',
  privacyAccepted: true,
};
const INVITATION: AccessToken = { kind: 'invitation', token: 'k3J8' };
const VERSION = 'v1';

function sessionOf(user: PublishedUser | null): SessionOutcome {
  const snapshot: SessionSnapshot = {
    user,
    features: { passwordReset: false, registration: false },
    contentVersion: VERSION,
  };
  return { kind: 'session', snapshot };
}

function rateLimited(retryAfterSeconds: number | null): SessionOutcome {
  return { kind: 'rate-limited', message: 'Demasiados intentos.', retryAfterSeconds };
}

function setup(outcomes: readonly SessionOutcome[]) {
  let index = 0;
  const fetchSession = vi.fn(async () => {
    const next = outcomes[Math.min(index, outcomes.length - 1)];
    index += 1;
    if (next === undefined) throw new Error('no outcome');
    return next;
  });
  const budget = createAttemptBudget({ totalMs: 20_000, now: () => Date.now() });
  budget.begin();
  const events: string[] = [];
  const requestSignIn = vi.fn<RequestSignIn>(async () => {
    events.push(`sign-in with ${budget.remainingMs()} ms left`);
    await new Promise((resolve) => setTimeout(resolve, 60_000));
    return ANA;
  });
  const forgetContentCopy = vi.fn(async () => {
    events.push('forget the copy');
  });
  const storeSession = vi.fn<(snapshot: SessionSnapshot) => void>();
  const read = createSessionReader({
    fetchSession,
    storeSession,
    requestSignIn,
    forgetContentCopy,
    budget,
  });
  return { fetchSession, requestSignIn, forgetContentCopy, storeSession, budget, events, read };
}

describe('the session reader', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('hands the content version of an account that is ready and stores the session', async () => {
    const { storeSession, requestSignIn, read } = setup([sessionOf(ANA)]);
    expect(await read({ signal: new AbortController().signal })).toEqual({
      kind: 'ready',
      contentVersion: VERSION,
    });
    expect(storeSession).toHaveBeenCalledOnce();
    expect(requestSignIn).not.toHaveBeenCalled();
  });

  it('with user: null forgets the copy, asks for the sign-in as a page and reads again', async () => {
    const { fetchSession, requestSignIn, events, read } = setup([sessionOf(null), sessionOf(ANA)]);
    const result = read({ signal: new AbortController().signal });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(await result).toEqual({ kind: 'ready', contentVersion: VERSION });
    expect(requestSignIn).toHaveBeenCalledWith({
      presentation: 'page',
      reason: 'boot',
      token: null,
    });
    expect(events[0]).toBe('forget the copy');
    expect(fetchSession).toHaveBeenCalledTimes(2);
  });

  it('gives the attempt a whole budget once the sign-in ends', async () => {
    const { budget, read } = setup([sessionOf(null), sessionOf(ANA)]);
    await vi.advanceTimersByTimeAsync(18_000);
    const result = read({ signal: new AbortController().signal });
    await vi.advanceTimersByTimeAsync(60_000);
    await result;
    expect(budget.remainingMs()).toBe(20_000);
  });

  it('asks for the sign-in only once the copy is forgotten', async () => {
    const { forgetContentCopy, requestSignIn, read } = setup([sessionOf(null), sessionOf(ANA)]);
    let forgotten: () => void = () => {};
    forgetContentCopy.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          forgotten = resolve;
        }),
    );
    void read({ signal: new AbortController().signal });
    await vi.advanceTimersByTimeAsync(1_000);
    expect(requestSignIn).not.toHaveBeenCalled();
    forgotten();
    await vi.advanceTimersByTimeAsync(0);
    expect(requestSignIn).toHaveBeenCalledOnce();
  });

  it('asks for the access with the token even with a live session, and only once', async () => {
    const { requestSignIn, forgetContentCopy, read } = setup([sessionOf(ANA), sessionOf(ANA)]);
    const result = read({ signal: new AbortController().signal, token: INVITATION });
    await vi.advanceTimersByTimeAsync(60_000);
    await result;
    expect(requestSignIn).toHaveBeenCalledOnce();
    expect(requestSignIn).toHaveBeenCalledWith({
      presentation: 'page',
      reason: 'boot',
      token: INVITATION,
    });
    expect(forgetContentCopy).not.toHaveBeenCalled();
  });

  it('asks for the access of an account that has not accepted the current notice', async () => {
    const { requestSignIn, forgetContentCopy, read } = setup([
      sessionOf({ ...ANA, privacyAccepted: false }),
      sessionOf(ANA),
    ]);
    const result = read({ signal: new AbortController().signal });
    await vi.advanceTimersByTimeAsync(60_000);
    await result;
    expect(requestSignIn).toHaveBeenCalledOnce();
    expect(forgetContentCopy).not.toHaveBeenCalled();
  });

  it('waits a Retry-After that fits and asks once more', async () => {
    const { fetchSession, read } = setup([rateLimited(2), sessionOf(ANA)]);
    let result: unknown;
    void read({ signal: new AbortController().signal }).then((value) => {
      result = value;
    });
    await vi.advanceTimersByTimeAsync(1_999);
    expect(fetchSession).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(1);
    expect(result).toEqual({ kind: 'ready', contentVersion: VERSION });
  });

  it('waits a second at least, even when the server says Retry-After: 0', async () => {
    const { fetchSession, read } = setup([rateLimited(0), sessionOf(ANA)]);
    const result = read({ signal: new AbortController().signal });
    await vi.advanceTimersByTimeAsync(999);
    expect(fetchSession).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(1);
    expect(await result).toEqual({ kind: 'ready', contentVersion: VERSION });
    expect(fetchSession).toHaveBeenCalledTimes(2);
  });

  it.each([60, null])('is unreachable with status when Retry-After is %s', async (seconds) => {
    const { fetchSession, read } = setup([rateLimited(seconds)]);
    expect(await read({ signal: new AbortController().signal })).toEqual({
      kind: 'unreachable',
      failure: 'status',
    });
    expect(fetchSession).toHaveBeenCalledOnce();
  });

  it('does not wait a Retry-After longer than what is left of the attempt', async () => {
    const { fetchSession, read } = setup([rateLimited(2), sessionOf(ANA)]);
    await vi.advanceTimersByTimeAsync(19_000);
    expect(await read({ signal: new AbortController().signal })).toEqual({
      kind: 'unreachable',
      failure: 'status',
    });
    expect(fetchSession).toHaveBeenCalledOnce();
  });

  it('stops a Retry-After wait when the attempt aborts, and asks nothing else', async () => {
    const { fetchSession, read } = setup([rateLimited(5), sessionOf(ANA)]);
    const controller = new AbortController();
    const result = read({ signal: controller.signal });
    await vi.advanceTimersByTimeAsync(1_000);
    controller.abort();
    expect(await result).toEqual({ kind: 'unreachable', failure: 'timeout' });
    expect(fetchSession).toHaveBeenCalledOnce();
  });

  it('is unreachable with network, or with timeout once the attempt aborted', async () => {
    const network = setup([{ kind: 'unreachable' }]);
    expect(await network.read({ signal: new AbortController().signal })).toEqual({
      kind: 'unreachable',
      failure: 'network',
    });
    const controller = new AbortController();
    controller.abort();
    const timeout = setup([{ kind: 'unreachable' }]);
    expect(await timeout.read({ signal: controller.signal })).toEqual({
      kind: 'unreachable',
      failure: 'timeout',
    });
  });
});
