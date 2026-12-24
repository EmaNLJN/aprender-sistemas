import { beforeEach, describe, expect, it, vi } from 'vitest';
import curriculum from '../../../../build/curriculum.json';
import type { FakeReply } from '../../shared/api/http/fake-fetch';

interface Setup {
  signedInAs?: number;
  syncing?: boolean;
}

const ACCOUNT = { id: 41, name: 'Ana Pérez', email: 'ana@x.com', role: 'student' as const };
const RESET_REPLIES: readonly FakeReply[] = [
  { status: 201, json: {} },
  { status: 200, json: { userId: 41, epoch: 7, revision: 3, resetAt: null } },
  { status: 200, json: { epoch: 8, revision: 4 } },
];
const EXPIRED: FakeReply = {
  status: 401,
  json: { code: 'unauthenticated', message: 'Iniciá sesión para continuar.' },
};

async function assemble(
  replies: readonly FakeReply[],
  { signedInAs = 41, syncing = false }: Setup = {},
) {
  const events: string[] = [];
  const record = (event: string) => () => {
    events.push(event);
    return true;
  };
  const engine = (name: string) => ({
    reset: () => {
      events.push(name);
      return { removed: true };
    },
  });
  const requestSignIn = vi.fn(async () => ({ ...ACCOUNT, id: signedInAs }));
  const reloadDocument = vi.fn();
  const sync = {
    isRunning: () => syncing,
    exclusive: <T>(_kind: string, task: () => Promise<T>) => task(),
    beginOwnReset: record('own reset begins'),
    afterOwnReset: async () => void events.push('own reset ends'),
  };
  vi.doMock('../progress-sync/app-progress-sync', () => ({ appProgressSync: () => sync }));

  vi.doMock('../content/content', () => ({ getContent: () => curriculum }));
  vi.doMock('../../entities/guide', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    routeStore: { reset: record('route') },
  }));
  vi.doMock('../legacy/lab-api', () => ({ labApi: { reset: record('lab') } }));
  vi.doMock('../progress-sync/app-progress-sync', () => ({
    appProgressSync: () => ({ isRunning: () => false }),
  }));
  vi.doMock('../../entities/campaign', () => ({ campaignEngine: engine('campaign') }));
  vi.doMock('../../entities/systems-workshop', () => ({ systemsEngine: engine('systems') }));
  vi.doMock('../../pages/systems/session', () => ({ resetSimulations: record('simulations') }));
  vi.doMock('../../pages/route', () => ({ focusTimer: { reset: record('timer') } }));
  vi.doMock('../../features/sign-in', async () => ({
    ...(await vi.importActual<object>('../../features/sign-in/model/reauthenticate')),
    requestSignIn,
  }));
  vi.doMock('../../shared/lib/reload-document', () => ({ reloadDocument }));
  const { createApiClient } = await import('../../shared/api/http');
  const { createFakeFetch } = await import('../../shared/api/http/fake-fetch');
  const fake = createFakeFetch(replies);
  vi.doMock('../account/api-client', () => ({
    apiClient: createApiClient({ fetch: fake.fetch, readCookies: () => 'XSRF-TOKEN=abc' }),
  }));
  const { sessionStore } = await import('../../entities/session');
  sessionStore.getState().applyUser({ ...ACCOUNT, privacyAccepted: true });
  const { appProgressBackup } = await import('./app-progress-backup');
  return { backup: appProgressBackup(), events, requestSignIn, reloadDocument };
}

describe('appProgressBackup', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('resets the stores and then the session: simulations first, the timer last', async () => {
    const { backup, events } = await assemble(RESET_REPLIES);
    await backup.resetAll({ password: 'secreta' });
    expect(events).toEqual(['route', 'lab', 'campaign', 'systems', 'simulations', 'timer']);
  });

  it('tells the engine to leave out what it clears, once the server confirmed', async () => {
    const { backup, events } = await assemble(RESET_REPLIES, { syncing: true });
    await backup.resetAll({ password: 'secreta' });
    expect(events[0]).toBe('own reset begins');
    expect(events.slice(-2)).toEqual(['timer', 'own reset ends']);
  });

  it('asks to sign in again in a dialog when the session expired, and deletes nothing', async () => {
    const { backup, events, requestSignIn, reloadDocument } = await assemble([EXPIRED]);
    expect(await backup.resetAll({ password: 'secreta' })).toMatchObject({
      refusal: { clearPassword: true },
    });
    expect(requestSignIn).toHaveBeenCalledWith({ presentation: 'dialog', reason: 'expired' });
    expect(reloadDocument).not.toHaveBeenCalled();
    expect(events).toEqual([]);
  });

  it('reloads the document when another account signs in', async () => {
    const { backup, events, reloadDocument } = await assemble([EXPIRED], { signedInAs: 99 });
    await backup.resetAll({ password: 'secreta' });
    expect(reloadDocument).toHaveBeenCalledOnce();
    expect(events).toEqual([]);
  });
});
