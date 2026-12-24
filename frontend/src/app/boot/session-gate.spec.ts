import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PublishedUser, SessionOutcome, SessionSnapshot } from '../../entities/session';
import type { AccessToken, RequestSignIn } from '../../features/sign-in';
import { createAttemptBudget } from './attempt-budget';
import { createSessionGate, type SessionGateOptions } from './session-gate';
import type { SessionView } from './session-view';

const ANA: PublishedUser = {
  id: 41,
  name: 'Ana Pérez',
  email: 'ana@x.com',
  role: 'student',
  privacyAccepted: true,
};
const INVITATION: AccessToken = { kind: 'invitation', token: 'k3J8' };

function snapshotOf(user: PublishedUser | null): SessionSnapshot {
  return { user, features: { passwordReset: false, registration: false }, contentVersion: 'v1' };
}

function sessionOf(user: PublishedUser | null): SessionOutcome {
  return { kind: 'session', snapshot: snapshotOf(user) };
}

function deferred<T>() {
  let resolve: (value: T) => void = () => {};
  const promise = new Promise<T>((onResolve) => {
    resolve = onResolve;
  });
  return { promise, resolve };
}

function setup(
  outcomes: readonly (SessionOutcome | Promise<SessionOutcome>)[],
  overrides: Partial<SessionGateOptions> = {},
) {
  let index = 0;
  const fetchSession = vi.fn(async () => {
    const next = outcomes[Math.min(index, outcomes.length - 1)];
    index += 1;
    if (next === undefined) throw new Error('no outcome');
    return next;
  });
  const signIn = deferred<PublishedUser>();
  const view = {
    showLoading: vi.fn<SessionView['showLoading']>(),
    clear: vi.fn<SessionView['clear']>(),
  };
  const budget = createAttemptBudget({ totalMs: 20_000, now: () => Date.now() });
  const options: SessionGateOptions = {
    fetchSession,
    storeSession: vi.fn(),
    takeAccessToken: vi.fn(() => null),
    requestSignIn: vi.fn<RequestSignIn>(() => signIn.promise),
    forgetContentCopy: vi.fn(async () => {}),
    onReady: vi.fn(),
    view,
    budget,
    loadingDelayMs: 400,
    ...overrides,
  };
  const stage = createSessionGate(options);
  let resolved = false;
  const finished = stage.run().then(() => {
    resolved = true;
  });
  return { options, view, fetchSession, signIn, stage, finished, isResolved: () => resolved };
}

const flush = () => vi.advanceTimersByTimeAsync(0);

describe('the session stage', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('asks for the session once, resolves when the account is ready and leaves its read once', async () => {
    const { options, fetchSession, stage, finished } = setup([sessionOf(ANA)]);
    await finished;
    expect(fetchSession).toHaveBeenCalledOnce();
    expect(options.storeSession).toHaveBeenCalledWith(snapshotOf(ANA));
    expect(options.onReady).toHaveBeenCalledOnce();
    expect(options.requestSignIn).not.toHaveBeenCalled();
    expect(stage.takeRead()).toEqual({ kind: 'ready', contentVersion: 'v1' });
    expect(stage.takeRead()).toBeNull();
  });

  it('leaves no timer acting after a fast answer, even where clearTimeout cancels nothing', async () => {
    vi.spyOn(globalThis, 'clearTimeout').mockImplementation(() => undefined);
    const { view, finished } = setup([sessionOf(ANA)]);
    await finished;
    await vi.advanceTimersByTimeAsync(30_000);
    expect(view.showLoading).not.toHaveBeenCalled();
  });

  it('says it is connecting after 400 ms, and clears it when the session arrives', async () => {
    const pending = deferred<SessionOutcome>();
    const { view, finished } = setup([pending.promise]);
    await vi.advanceTimersByTimeAsync(399);
    expect(view.showLoading).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(view.showLoading).toHaveBeenCalledOnce();
    pending.resolve(sessionOf(ANA));
    await finished;
    expect(view.clear).toHaveBeenCalledOnce();
  });

  it('without an account forgets the copy, asks for the sign-in as a page and asks for the session once more', async () => {
    const { options, fetchSession, signIn, finished, isResolved } = setup([
      sessionOf(null),
      sessionOf(ANA),
    ]);
    await flush();
    expect(options.forgetContentCopy).toHaveBeenCalledOnce();
    expect(options.requestSignIn).toHaveBeenCalledWith({
      presentation: 'page',
      reason: 'boot',
      token: null,
    });
    expect(isResolved()).toBe(false);
    signIn.resolve(ANA);
    await finished;
    expect(fetchSession).toHaveBeenCalledTimes(2);
    expect(options.onReady).toHaveBeenCalledOnce();
  });

  it('fires no cap and shows no wait while a sign-in lasts longer than the cap', async () => {
    const { view, fetchSession, signIn, stage, finished } = setup([
      sessionOf(null),
      sessionOf(ANA),
    ]);
    await flush();
    await vi.advanceTimersByTimeAsync(120_000);
    expect(view.showLoading).not.toHaveBeenCalled();
    expect(fetchSession).toHaveBeenCalledOnce();
    signIn.resolve(ANA);
    await finished;
    expect(stage.takeRead()).toEqual({ kind: 'ready', contentVersion: 'v1' });
  });

  it('takes its wait down before asking for the sign-in', async () => {
    const pending = deferred<SessionOutcome>();
    const { view, options } = setup([pending.promise, sessionOf(ANA)]);
    await vi.advanceTimersByTimeAsync(400);
    pending.resolve(sessionOf(null));
    await flush();
    expect(options.requestSignIn).toHaveBeenCalledOnce();
    expect(view.clear).toHaveBeenCalledOnce();
  });

  const limitedFor = (retryAfterSeconds: number): SessionOutcome => ({
    kind: 'rate-limited',
    message: 'Demasiados intentos.',
    retryAfterSeconds,
  });

  it('keeps saying it is connecting while it waits a Retry-After', async () => {
    const { view, finished } = setup([limitedFor(15), sessionOf(ANA)]);
    await vi.advanceTimersByTimeAsync(400);
    expect(view.showLoading).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(14_599);
    expect(view.clear).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await finished;
    expect(view.clear).toHaveBeenCalledOnce();
  });

  it('says it is connecting while the copy is being forgotten', async () => {
    const forgetContentCopy = () => new Promise<void>((resolve) => setTimeout(resolve, 1_000));
    const { view } = setup([sessionOf(null)], { forgetContentCopy });
    await vi.advanceTimersByTimeAsync(400);
    expect(view.showLoading).toHaveBeenCalledOnce();
    expect(view.clear).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(600);
    expect(view.clear).toHaveBeenCalledOnce();
  });

  it('waits again, with its wait shown, for the read that follows a sign-in', async () => {
    const after = deferred<SessionOutcome>();
    const { view, signIn, finished } = setup([sessionOf(null), after.promise]);
    await flush();
    signIn.resolve(ANA);
    await vi.advanceTimersByTimeAsync(399);
    expect(view.showLoading).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(view.showLoading).toHaveBeenCalledOnce();
    after.resolve(sessionOf(ANA));
    await finished;
  });

  it('gives the read after a late sign-in 20 s of its own', async () => {
    const first = deferred<SessionOutcome>();
    let calls = 0;
    const fetchSession = vi.fn(({ signal }: { readonly signal: AbortSignal }) => {
      calls += 1;
      if (calls === 1) return first.promise;
      return new Promise<SessionOutcome>((resolve) => {
        signal.addEventListener('abort', () => resolve({ kind: 'unreachable' }));
      });
    });
    const forgetContentCopy = () => new Promise<void>((resolve) => setTimeout(resolve, 3_000));
    const { signIn, isResolved } = setup([], { fetchSession, forgetContentCopy });
    await vi.advanceTimersByTimeAsync(18_000);
    first.resolve(sessionOf(null));
    await vi.advanceTimersByTimeAsync(3_000);
    signIn.resolve(ANA);
    await vi.advanceTimersByTimeAsync(19_999);
    expect(isResolved()).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(isResolved()).toBe(true);
  });

  it('with a token asks for the access even with a live session, and only once', async () => {
    const takeAccessToken = vi
      .fn<() => AccessToken | null>()
      .mockReturnValueOnce(INVITATION)
      .mockReturnValue(null);
    const { options, signIn, finished } = setup([sessionOf(ANA), sessionOf(ANA)], {
      takeAccessToken,
    });
    await flush();
    expect(options.requestSignIn).toHaveBeenCalledWith({
      presentation: 'page',
      reason: 'boot',
      token: INVITATION,
    });
    signIn.resolve(ANA);
    await finished;
    expect(options.requestSignIn).toHaveBeenCalledOnce();
  });

  it('keeps the token of the link through an unreachable read and hands it to the next read', async () => {
    const takeAccessToken = vi
      .fn<() => AccessToken | null>()
      .mockReturnValueOnce(INVITATION)
      .mockReturnValue(null);
    const { options, stage, finished } = setup(
      [{ kind: 'unreachable' }, { kind: 'unreachable' }, sessionOf(ANA)],
      { takeAccessToken },
    );
    await finished;
    expect(stage.takeRead()).toEqual({ kind: 'unreachable', failure: 'network' });
    expect(await stage.readAgain({ signal: new AbortController().signal })).toEqual({
      kind: 'unreachable',
      failure: 'network',
    });
    void stage.readAgain({ signal: new AbortController().signal });
    await flush();
    expect(options.requestSignIn).toHaveBeenCalledOnce();
    expect(options.requestSignIn).toHaveBeenCalledWith({
      presentation: 'page',
      reason: 'boot',
      token: INVITATION,
    });
    expect(takeAccessToken).toHaveBeenCalledOnce();
  });

  it('spends the token once a session answered, even if a later read fails', async () => {
    const takeAccessToken = vi
      .fn<() => AccessToken | null>()
      .mockReturnValueOnce(INVITATION)
      .mockReturnValue(null);
    const { options, signIn, stage, finished } = setup(
      [sessionOf(ANA), { kind: 'unreachable' }, sessionOf(ANA)],
      { takeAccessToken },
    );
    await flush();
    signIn.resolve(ANA);
    await finished;
    expect(stage.takeRead()).toEqual({ kind: 'unreachable', failure: 'network' });
    expect(await stage.readAgain({ signal: new AbortController().signal })).toEqual({
      kind: 'ready',
      contentVersion: 'v1',
    });
    expect(options.requestSignIn).toHaveBeenCalledOnce();
  });

  it('reads again without the wait of the stage and leaves its view alone', async () => {
    const pending = deferred<SessionOutcome>();
    const { view, stage, finished } = setup([{ kind: 'unreachable' }, pending.promise]);
    await finished;
    const again = stage.readAgain({ signal: new AbortController().signal });
    await vi.advanceTimersByTimeAsync(1_000);
    pending.resolve(sessionOf(ANA));
    expect(await again).toEqual({ kind: 'ready', contentVersion: 'v1' });
    expect(view.showLoading).not.toHaveBeenCalled();
    expect(view.clear).toHaveBeenCalledOnce();
  });

  it('asks for the access when the account has not accepted the current notice', async () => {
    const pendingNotice = snapshotOf({ ...ANA, privacyAccepted: false });
    const { options, signIn, finished } = setup([
      { kind: 'session', snapshot: pendingNotice },
      sessionOf(ANA),
    ]);
    await flush();
    expect(options.storeSession).toHaveBeenCalledWith(pendingNotice);
    expect(options.requestSignIn).toHaveBeenCalledOnce();
    signIn.resolve(ANA);
    await finished;
    expect(options.onReady).toHaveBeenCalledOnce();
  });

  it('resolves without the account when the session does not answer, and leaves the failure to the content', async () => {
    const { options, view, stage, finished } = setup([{ kind: 'unreachable' }]);
    await finished;
    expect(options.onReady).not.toHaveBeenCalled();
    expect(view.clear).toHaveBeenCalledOnce();
    expect(stage.takeRead()).toEqual({ kind: 'unreachable', failure: 'network' });
  });

  it('aborts the request at the 20 s of the attempt and leaves a timeout', async () => {
    const fetchSession = vi.fn(
      ({ signal }: { readonly signal: AbortSignal }) =>
        new Promise<SessionOutcome>((resolve) => {
          signal.addEventListener('abort', () => resolve({ kind: 'unreachable' }));
        }),
    );
    const { stage, isResolved } = setup([], { fetchSession });
    await vi.advanceTimersByTimeAsync(19_999);
    expect(isResolved()).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(isResolved()).toBe(true);
    expect(stage.takeRead()).toEqual({ kind: 'unreachable', failure: 'timeout' });
  });

  it('waits a Retry-After that fits and asks again; one that does not fit leaves status', async () => {
    const limited = (seconds: number): SessionOutcome => ({
      kind: 'rate-limited',
      message: 'Demasiados intentos. Esperá un momento antes de volver a probar.',
      retryAfterSeconds: seconds,
    });
    const fits = setup([limited(2), sessionOf(ANA)]);
    await vi.advanceTimersByTimeAsync(2_000);
    await fits.finished;
    expect(fits.fetchSession).toHaveBeenCalledTimes(2);
    expect(fits.stage.takeRead()).toEqual({ kind: 'ready', contentVersion: 'v1' });
    const tooLong = setup([limited(30)]);
    await tooLong.finished;
    expect(tooLong.stage.takeRead()).toEqual({ kind: 'unreachable', failure: 'status' });
  });
});
