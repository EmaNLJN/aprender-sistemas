import { describe, expect, it } from 'vitest';
import type {
  ProgressBackup,
  ResetConfirmation,
  ResetOutcome,
} from '../../features/progress-backup';
import { BUSY, createProgressSync, type ProgressSyncEngine } from '../../features/progress-sync';
import {
  bootOptions,
  countingFill,
  fakeScheduler,
  fakeStores,
  fakeTransport,
} from '../../features/progress-sync/model/progress-sync.fixture';
import { photoFactory } from '../../features/progress-sync/model/server-rows.factory';
import { createApiClient } from '../../shared/api/http';
import { createFakeFetch, type FakeReply } from '../../shared/api/http/fake-fetch';
import { createServerReset, RESET_UNKNOWN } from './server-reset';
import { withProgressSync } from './with-progress-sync';

const RESTARTED = 'Progreso reiniciado. Un nuevo comienzo.';
const IMPORTED_BY_SERVER = 'Copia importada y combinada con el progreso de tu cuenta.';
const BUSY_REFUSED = { refusal: expect.objectContaining({ generalMessages: [BUSY] }) };

const CONFIRMED: FakeReply = { status: 201, json: {} };
const SNAPSHOT: FakeReply = { status: 200, json: { epoch: 1 } };
const RESET: FakeReply = { status: 200, json: { epoch: 2, revision: 1 } };
const RESET_PATHS = ['/api/auth/confirm-password', '/api/progress', '/api/progress/reset'];

function fakeBackup(events: string[]): ProgressBackup {
  return {
    exportProgress: () => ({ fileName: 'f.json', text: '{}' }),
    listBackups: () => [],
    readBackup: () => undefined,
    planImport: (text) => ({ route: { state: text as never, lossy: false }, sections: [] }),
    applyImport: async () => {
      events.push('local import');
      return { notice: 'local' };
    },
    resetAll: async (confirmation) => {
      events.push(`reset ${confirmation?.password ?? ''}`);
      return { notice: RESTARTED };
    },
  };
}

function fakeSync(events: string[], running = true) {
  return {
    isRunning: () => running,
    exclusive: async <T>(kind: 'import' | 'reset', task: () => Promise<T>): Promise<T> => {
      events.push(`exclusive ${kind}`);
      return task();
    },
    withoutEnqueuing: async <T>(task: () => Promise<T>): Promise<T> => {
      events.push('quiet start');
      const result = await task();
      events.push('quiet end');
      return result;
    },
    importFile: async (text: string) => {
      events.push(`server import ${text}`);
      return IMPORTED_BY_SERVER;
    },
    afterOwnReset: async () => {
      events.push('new epoch');
    },
  };
}

describe('withProgressSync', () => {
  it('sends the planned file to the server instead of merging it locally', async () => {
    const events: string[] = [];
    const backup = withProgressSync(fakeBackup(events), fakeSync(events));
    const plan = backup.planImport('{"version":1}');
    expect(await backup.applyImport(plan)).toEqual({ notice: IMPORTED_BY_SERVER });
    expect(events).toEqual(['server import {"version":1}']);
  });

  it('resets under the guard, without enqueueing, and then loads the new epoch', async () => {
    const events: string[] = [];
    const backup = withProgressSync(fakeBackup(events), fakeSync(events));
    await backup.resetAll({ password: 'secreta' });
    expect(events).toEqual([
      'exclusive reset',
      'quiet start',
      'reset secreta',
      'quiet end',
      'new epoch',
    ]);
  });

  it('keeps what F8 does while the engine has not booted', async () => {
    const events: string[] = [];
    const backup = withProgressSync(fakeBackup(events), fakeSync(events, false));
    await backup.applyImport(backup.planImport('{"version":1}'));
    await backup.resetAll({ password: 'secreta' });
    expect(events).toEqual(['local import', 'reset secreta']);
  });
});

async function bootedEngine() {
  const network = fakeTransport();
  const clock = fakeScheduler();
  const local = fakeStores();
  network.reads.push({ kind: 'photo', photo: photoFactory.build(), etag: null });
  const engine = createProgressSync({
    transport: network.transport,
    stores: local.stores,
    scheduler: clock.scheduler,
    randomFill: countingFill(),
  });
  await engine.boot(bootOptions().options);
  engine.start();
  return { engine, network, clock, local };
}

// «Borrar todo» as Método runs it: the real server step of F8 over a fetch that can hold one path.
function backupOverServer(
  engine: ProgressSyncEngine,
  replies: readonly (FakeReply | 'network-error')[],
  heldPath?: string,
) {
  const fake = createFakeFetch(replies);
  let release: () => void = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  let holding = heldPath !== undefined;
  const client = createApiClient({
    fetch: async (path, init) => {
      const reply = await fake.fetch(path, init);
      if (holding && path === heldPath) {
        holding = false;
        await held;
      }
      return reply;
    },
    readCookies: () => 'XSRF-TOKEN=t',
  });
  const serverReset = createServerReset({
    client,
    accountId: () => 41,
    reauthenticate: async () => 'same-account',
  });
  const resetAll = async (confirmation?: ResetConfirmation): Promise<ResetOutcome> => {
    const answer = await serverReset(confirmation ?? { password: '' });
    return answer.confirmed ? { notice: RESTARTED } : { refusal: answer.refusal };
  };
  const backup = withProgressSync({ ...fakeBackup([]), resetAll }, engine);
  const paths = () => fake.calls.map((call) => call.path);
  return { backup, paths, release: () => release() };
}

describe('withProgressSync over the real engine', () => {
  it('answers BUSY to a second «Borrar todo» while the first one is on its way (F8-Q3)', async () => {
    const { engine } = await bootedEngine();
    const { backup, paths, release } = backupOverServer(
      engine,
      [CONFIRMED, SNAPSHOT, RESET],
      '/api/progress/reset',
    );
    const page = new AbortController();
    const first = backup.resetAll({ password: 'secreta', signal: page.signal });
    await expect.poll(paths).toEqual(RESET_PATHS);
    page.abort(); // the student leaves Método with the reset already sent, comes back and confirms
    expect(await backup.resetAll({ password: 'secreta' })).toEqual(BUSY_REFUSED);
    expect(await backup.applyImport(backup.planImport('{"version":1}'))).toEqual({ notice: BUSY });
    expect(paths()).toEqual(RESET_PATHS);
    release();
    expect(await first).toEqual({ notice: RESTARTED });
  });

  it('frees the guard once a reset cancelled before it left gets its pending answer', async () => {
    const { engine } = await bootedEngine();
    const { backup, paths, release } = backupOverServer(
      engine,
      [CONFIRMED, CONFIRMED, SNAPSHOT, RESET],
      '/api/auth/confirm-password',
    );
    const page = new AbortController();
    const first = backup.resetAll({ password: 'secreta', signal: page.signal });
    await expect.poll(paths).toEqual(['/api/auth/confirm-password']);
    page.abort();
    expect(await backup.resetAll({ password: 'secreta' })).toEqual(BUSY_REFUSED);
    release();
    expect(await first).toHaveProperty('refusal');
    expect(engine.state.getState().busy).toBeNull();
    expect(await backup.resetAll({ password: 'secreta' })).toEqual({ notice: RESTARTED });
    expect(paths()).toEqual(['/api/auth/confirm-password', ...RESET_PATHS]);
  });

  it('keeps the queue when it cannot know the outcome, and the next send sets it aside', async () => {
    const { engine, network, clock, local } = await bootedEngine();
    const { backup } = backupOverServer(engine, [CONFIRMED, SNAPSHOT, 'network-error']);
    local.edit('route', (route) => route.completed.push('rust-1-1'));
    expect(await backup.resetAll({ password: 'secreta' })).toEqual({
      refusal: expect.objectContaining({ generalMessages: [RESET_UNKNOWN] }),
    });
    expect(network.calls.reads).toHaveLength(1);
    expect(engine.state.getState()).toMatchObject({ unsentCount: 1, epochChange: null });

    network.sends.push(() => ({ kind: 'failed', failure: { kind: 'epoch-mismatch' } }));
    network.reads.push({ kind: 'photo', photo: photoFactory.build({ epoch: 2 }), etag: null });
    await clock.advance(5_000);
    expect(engine.state.getState()).toMatchObject({
      unsentCount: 0,
      epochChange: { copy: { count: 1 } },
    });
  });
});
