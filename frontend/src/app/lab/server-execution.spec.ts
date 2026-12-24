import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RequestSignIn } from '../../features/sign-in';

const fakes = vi.hoisted(() => ({
  requestSignIn: vi.fn<RequestSignIn>(),
  reloadDocument: vi.fn(),
}));

vi.mock('../../features/sign-in/requests', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  requestSignIn: fakes.requestSignIn,
}));
vi.mock('../../shared/lib/reload-document', () => ({ reloadDocument: fakes.reloadDocument }));

const { sessionStore } = await import('../../entities/session');
const { labTransport } = await import('./server-execution');

const STUDENT = { id: 41 } as Parameters<ReturnType<typeof sessionStore.getState>['applyUser']>[0];
const REQUEST = {
  exercise: { id: 'rust-01', language: 'rust' as const, tests: [] },
  draft: 'fn a() {}',
  customTest: '',
};

function expiredSession() {
  return vi.fn<(path: string, init: RequestInit) => Promise<Response>>(async () => {
    const body = JSON.stringify({ message: 'Iniciá sesión.', code: 'unauthenticated' });
    return new Response(body, { status: 401 });
  });
}

describe('the composition of the lab with /api/runs (A4 FR-012)', () => {
  let fetch: ReturnType<typeof expiredSession>;

  beforeEach(() => {
    vi.clearAllMocks();
    fetch = expiredSession();
    vi.stubGlobal('window', { fetch });
    vi.stubGlobal('document', { cookie: 'XSRF-TOKEN=abc' });
    sessionStore.getState().applyUser(STUDENT);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const run = () =>
    labTransport.run({ ...REQUEST, signal: new AbortController().signal }, () => undefined);

  it('submits as the account of the session', async () => {
    fakes.requestSignIn.mockResolvedValue(STUDENT);

    await run();

    expect(fetch.mock.calls[0]?.[1].headers).toMatchObject({ 'X-Taller-User': '41' });
  });

  it('after a 401 asks that account to sign in again, and keeps the page for the same one', async () => {
    fakes.requestSignIn.mockResolvedValue(STUDENT);

    await run();

    expect(fakes.requestSignIn).toHaveBeenCalledWith({ presentation: 'dialog', reason: 'expired' });
    await new Promise((resolve) => setTimeout(resolve));
    expect(fakes.reloadDocument).not.toHaveBeenCalled();
  });

  it('reloads the page when another account signs in', async () => {
    fakes.requestSignIn.mockResolvedValue({ ...STUDENT, id: 77 });

    await run();

    await vi.waitFor(() => expect(fakes.reloadDocument).toHaveBeenCalledTimes(1));
  });
});
