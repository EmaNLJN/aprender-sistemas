import { describe, expect, it, vi } from 'vitest';
import type { LabRecord, LabResultV1 } from '../../../entities/exercise';
import type { ImportOutcome, SendOutcome, SyncEnvelope, SyncFailure } from '../api/sync-transport';
import { createMemoryStorage, keysWithPrefix, type EnumerableStorage } from './account-space';
import { createProgressSync } from './create-progress-sync';
import { lostSince } from './lost-since';
import { CONTENT_VERSION } from './progress-context.fixture';
import {
  START,
  USER_ID,
  V1_KEYS,
  bootOptions,
  countingFill,
  fakeScheduler,
  fakeStores,
  fakeTransport,
  upToDate,
} from './progress-sync.fixture';
import type { Operation } from './operations';
import { emptyAreas, type ExerciseRow } from './server-rows';
import { areasWith, exerciseRowFactory, photoFactory } from './server-rows.factory';
import { blankCopy } from './sync-records';
import { BUSY, IMPORTED, IMPORT_UNREACHABLE, IMPORT_UNREADABLE, NOT_IMPORTED } from './sync-texts';
import { readV1Candidate, type V1Candidate } from './v1-import';

const T1 = '2026-10-28T11:00:00.000Z';

async function booted(setup: { photo?: boolean } = {}) {
  const network = fakeTransport();
  const clock = fakeScheduler();
  const local = fakeStores();
  if (setup.photo !== false)
    network.reads.push({
      kind: 'photo',
      photo: photoFactory.build(),
      etag: 'W/"u41.e1.r0.c0"',
    });
  const engine = createProgressSync({
    transport: network.transport,
    stores: local.stores,
    scheduler: clock.scheduler,
    randomFill: countingFill(),
  });
  const { options, backing, shared } = bootOptions();
  await engine.boot(options);
  engine.start();
  return { engine, network, clock, local, backing, options, shared };
}

function markStep(local: ReturnType<typeof fakeStores>, stepId: string): void {
  local.edit('route', (route) => {
    route.completed.push(stepId);
  });
}

describe('booting', () => {
  it('reads the photo and reports synced, writing nothing for a new account (FR-072)', async () => {
    const { engine, network, backing } = await booted();
    expect(network.calls.reads).toEqual([null]);
    expect(engine.state.getState()).toMatchObject({
      status: 'synced',
      mode: 'browser',
      unsentCount: 0,
    });
    expect(keysWithPrefix(backing, '')).toEqual([]);
  });

  it('writes the copy with its validator once the account has progress', async () => {
    const network = fakeTransport();
    network.reads.push({
      kind: 'photo',
      photo: photoFactory.build({ revision: 3 }),
      etag: 'W/"u41.e1.r3.c0"',
    });
    const engine = createProgressSync({
      transport: network.transport,
      stores: fakeStores().stores,
      scheduler: fakeScheduler().scheduler,
      randomFill: countingFill(),
    });
    const { options, backing } = bootOptions();
    await engine.boot(options);
    expect(JSON.parse(backing.getItem('taller-v2:41:copia')!)).toMatchObject({
      userId: USER_ID,
      revision: 3,
      etag: 'W/"u41.e1.r3.c0"',
    });
  });

  it('writes the photo rows into the stores before the views open them', async () => {
    const network = fakeTransport();
    const local = fakeStores();
    const photo = photoFactory.build({
      areas: areasWith({
        exercises: [
          exerciseRowFactory.build({
            reflection: { text: 'De la cuenta', at: T1 },
          }),
        ],
      }),
    });
    network.reads.push({ kind: 'photo', photo, etag: null });
    const engine = createProgressSync({
      transport: network.transport,
      stores: local.stores,
      scheduler: fakeScheduler().scheduler,
      randomFill: countingFill(),
    });
    await engine.boot(bootOptions().options);
    expect(local.snapshot.lab.records['rust-01'].reflection).toBe('De la cuenta');
  });

  it('keeps going offline with the local copy when the photo does not come', async () => {
    const { engine } = await booted({ photo: false });
    expect(engine.state.getState().status).toBe('offline');
  });

  it('refuses a photo of another account and stops (FR-066)', async () => {
    const network = fakeTransport();
    network.reads.push({
      kind: 'photo',
      photo: photoFactory.build({ userId: 7 }),
      etag: null,
    });
    const engine = createProgressSync({
      transport: network.transport,
      stores: fakeStores().stores,
      scheduler: fakeScheduler().scheduler,
      randomFill: countingFill(),
    });
    await engine.boot(bootOptions().options);
    expect(engine.state.getState()).toMatchObject({ accountMismatch: true, lostOnUnload: 0 });
    expect(engine.state.getState().status).toBeNull();
  });
});

describe('sending', () => {
  it('sends a change 2 s later, sealed with the device clock, and empties the queue', async () => {
    const { engine, network, clock, local } = await booted();
    markStep(local, 'rust-1-1');
    expect(engine.state.getState()).toMatchObject({
      status: 'pending',
      unsentCount: 1,
    });
    await clock.advance(1_999);
    expect(network.calls.sends).toEqual([]);
    await clock.advance(1);
    expect(network.calls.sends).toHaveLength(1);
    expect(network.calls.sends[0]).toMatchObject({
      epoch: 1,
      knownRevision: 0,
      knownContentVersion: CONTENT_VERSION,
      format: 2,
      sentAt: new Date(START + 2_000).toISOString(),
      operations: [
        {
          type: 'route.mark',
          kind: 'step',
          itemKey: 'rust-1-1',
          marked: true,
          at: new Date(START).toISOString(),
        },
      ],
    });
    expect(network.calls.sends[0].operations[0].id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(engine.state.getState()).toMatchObject({
      status: 'synced',
      unsentCount: 0,
      clockSkewMs: 0,
    });
  });

  it('joins three keystrokes of a reflection into one operation (FR-062)', async () => {
    const { network, clock, local } = await booted();
    for (const text of ['P', 'Pr', 'Pri'])
      local.edit('lab', (lab) => (lab.records['rust-01'] = { reflection: text }));
    await clock.advance(2_000);
    expect(
      network.calls.sends[0].operations.map((operation) => 'text' in operation && operation.text),
    ).toEqual(['Pri']);
  });

  it('reports the clock skew of the last answer, with its sign (FR-078)', async () => {
    const { engine, network, clock, local } = await booted();
    network.sends.push((envelope) => {
      const answer = upToDate(envelope);
      if (answer.kind !== 'answered') return answer;
      return {
        ...answer,
        response: {
          ...answer.response,
          serverTime: new Date(Date.parse(envelope.sentAt) + 150_000).toISOString(),
        },
      };
    });
    markStep(local, 'rust-1-1');
    await clock.advance(2_000);
    expect(engine.state.getState().clockSkewMs).toBe(-150_000);
  });

  it('keeps the queue offline and retries after 5 s with the same ids (FR-064)', async () => {
    const { engine, network, clock, local } = await booted();
    network.sends.push(() => ({
      kind: 'failed',
      failure: { kind: 'offline' },
    }));
    markStep(local, 'rust-1-1');
    await clock.advance(2_000);
    expect(engine.state.getState()).toMatchObject({
      status: 'offline',
      unsentCount: 1,
    });
    await clock.advance(5_000);
    expect(network.calls.sends.map((envelope) => envelope.operations[0].id)).toEqual([
      network.calls.sends[0].operations[0].id,
      network.calls.sends[0].operations[0].id,
    ]);
    expect(engine.state.getState().status).toBe('synced');
  });

  it('waits for Retry-After on a 429', async () => {
    const { network, clock, local } = await booted();
    network.sends.push(() => ({
      kind: 'failed',
      failure: { kind: 'refused', message: 'm', retryAfterSeconds: 30 },
    }));
    markStep(local, 'rust-1-1');
    await clock.advance(2_000 + 29_999);
    expect(network.calls.sends).toHaveLength(1);
    await clock.advance(1);
    expect(network.calls.sends).toHaveLength(2);
  });

  it('never sends more than 60 batches in a minute (FR-063)', async () => {
    const { engine, network, clock, local } = await booted();
    for (let index = 0; index < 61; index++) {
      markStep(local, `rust-step-${index}`);
      await engine.flushNow();
    }
    expect(network.calls.sends).toHaveLength(60);
    await clock.advance(59_999);
    expect(network.calls.sends).toHaveLength(60);
    await clock.advance(1);
    expect(network.calls.sends).toHaveLength(61);
  });

  it('splits a queue longer than a batch and ends synced (US4, scenario 2)', async () => {
    const { engine, network, clock, local } = await booted();
    local.edit('route', (route) => {
      route.completed = Array.from({ length: 201 }, (_, index) => `rust-step-${index}`);
    });
    await clock.advance(2_000);
    expect(network.calls.sends.map((envelope) => envelope.operations.length)).toEqual([200, 1]);
    expect(engine.state.getState().status).toBe('synced');
  });
});

describe('when it talks to the server (R7)', () => {
  it('waits for a pause in the typing, at most 10 s', async () => {
    const { network, clock, local } = await booted();
    for (let second = 0; second < 9; second++) {
      markStep(local, `rust-step-${second}`);
      await clock.advance(1_000);
    }
    expect(network.calls.sends).toHaveLength(0);
    await clock.advance(1_000);
    expect(network.calls.sends).toHaveLength(1);
  });

  it('asks again for a photo that did not come, with nothing to send', async () => {
    const { engine, network, clock, local } = await booted({ photo: false });
    network.reads.push({
      kind: 'photo',
      etag: null,
      photo: photoFactory.build({
        revision: 4,
        areas: areasWith({
          exercises: [exerciseRowFactory.build({ reflection: { text: 'De mi cuenta', at: T1 } })],
        }),
      }),
    });
    await clock.advance(5_000);
    expect(local.snapshot.lab.records['rust-01'].reflection).toBe('De mi cuenta');
    expect(engine.state.getState().status).toBe('synced');
  });

  it('asks for news after a boot that failed with a copy already stored', async () => {
    const network = fakeTransport();
    const clock = fakeScheduler();
    const engine = createProgressSync({
      transport: network.transport,
      stores: fakeStores().stores,
      scheduler: clock.scheduler,
      randomFill: countingFill(),
    });
    const { options, backing } = bootOptions();
    network.reads.push({
      kind: 'photo',
      photo: photoFactory.build({ revision: 3 }),
      etag: 'W/"a"',
    });
    await engine.boot(options);
    const reopened = createProgressSync({
      transport: network.transport,
      stores: fakeStores().stores,
      scheduler: clock.scheduler,
      randomFill: countingFill(),
    });
    await reopened.boot(bootOptions({}, backing).options);
    reopened.start();
    await clock.advance(5_000);
    expect(network.calls.sends.map((envelope) => envelope.operations)).toEqual([[]]);
    expect(reopened.state.getState().status).toBe('synced');
  });

  it('asks as soon as the connection is back, with nothing to send', async () => {
    const { engine, network, clock } = await booted({ photo: false });
    network.reads.push({ kind: 'photo', etag: null, photo: photoFactory.build() });
    engine.onOnline();
    await clock.advance(0);
    expect(network.calls.reads).toHaveLength(2);
  });

  it('leaves «signed-out» after signing in again with an empty queue', async () => {
    const { engine, network, clock } = await booted();
    network.sends.push(() => ({ kind: 'failed', failure: { kind: 'signed-out' } }));
    await clock.advance(120_000);
    engine.onVisible();
    await clock.advance(0);
    expect(engine.state.getState().status).toBe('signed-out');
    engine.resume();
    await clock.advance(0);
    expect(engine.state.getState().status).toBe('synced');
  });

  it('does not send before Retry-After while the student keeps typing (FR-076)', async () => {
    const { network, clock, local } = await booted();
    network.sends.push(() => ({
      kind: 'failed',
      failure: { kind: 'refused', message: 'm', retryAfterSeconds: 30 },
    }));
    markStep(local, 'rust-1-1');
    await clock.advance(2_000);
    markStep(local, 'rust-1-2');
    await clock.advance(29_999);
    expect(network.calls.sends).toHaveLength(1);
    await clock.advance(1);
    expect(network.calls.sends).toHaveLength(2);
  });

  it('does not send before Retry-After when it starts after a 503', async () => {
    const network = fakeTransport();
    network.reads.push({ kind: 'failed', failure: { kind: 'error', retryAfterSeconds: 60 } });
    const clock = fakeScheduler();
    const engine = createProgressSync({
      transport: network.transport,
      stores: fakeStores().stores,
      scheduler: clock.scheduler,
      randomFill: countingFill(),
    });
    const { options, backing } = bootOptions();
    const operation = {
      id: 'a',
      at: T1,
      type: 'route.mark',
      kind: 'step',
      itemKey: 'rust-1-1',
      marked: true,
    };
    backing.setItem(
      'taller-v2:41:cola',
      JSON.stringify({ format: 1, touchedAt: T1, operations: [operation] }),
    );
    await engine.boot(options);
    engine.start();
    await clock.advance(59_999);
    expect(network.calls.reads).toHaveLength(1);
    expect(network.calls.sends).toEqual([]);
  });
});

describe('a change made while its field was travelling, after failures (FR-002)', () => {
  const queuedIn = (backing: Awaited<ReturnType<typeof booted>>['backing']) =>
    JSON.parse(backing.getItem('taller-v2:41:cola')!).operations as { at: string; id: string }[];

  it('is dated 60 s after the one before it at most, however many times it fails', async () => {
    const { engine, network, clock, local, backing, options } = await booted();
    network.sends.push(
      ...Array.from({ length: 200 }, () => () => ({
        kind: 'failed' as const,
        failure: { kind: 'offline' as const },
      })),
    );
    markStep(local, 'rust-1-1');
    await clock.advance(1_000);
    let release = (): void => undefined;
    const send = network.transport.sendBatch.bind(network.transport);
    network.transport.sendBatch = async (...args) => {
      network.transport.sendBatch = send;
      await new Promise<void>((resolve) => (release = resolve));
      return send(...args);
    };
    await clock.advance(9_000);
    local.edit('route', (route) => (route.completed = []));
    await clock.advance(50 * 60_000);
    release();
    await clock.advance(60 * 60_000);
    const [first, second] = queuedIn(backing);
    expect(Date.parse(second.at) - Date.parse(first.at)).toBe(60_000);
    await createProgressSync({
      transport: network.transport,
      stores: local.stores,
      scheduler: clock.scheduler,
      randomFill: countingFill(),
    }).boot(options);
    expect(queuedIn(backing)).toEqual([first, second]);
    expect(engine.state.getState().unsentCount).toBe(2);
  });
});

describe('the queue after requests that failed', () => {
  it('keeps one operation of a field, however long the network is down', async () => {
    const { network, clock, local, backing } = await booted();
    network.sends.push(
      ...Array.from({ length: 200 }, () => () => ({
        kind: 'failed' as const,
        failure: { kind: 'offline' as const },
      })),
    );
    for (let change = 0; change < 40; change++) {
      local.edit('lab', (lab) => {
        lab.records['rust-01'] = { ...lab.records['rust-01'], reflection: `texto ${change}` };
      });
      await clock.advance(7_000);
    }
    expect(JSON.parse(backing.getItem('taller-v2:41:cola')!).operations).toHaveLength(1);
  });
});

describe('a mark left in the queue by an earlier document', () => {
  // The device clock went back an hour since: the mark would seem to live for that hour.
  it('is ignored when it claims more than the limit of a request', async () => {
    const { local, backing } = await booted();
    const id = '00000000-0000-4000-8000-000000000001';
    const at = new Date(START + 60 * 60_000).toISOString();
    backing.setItem(
      'taller-v2:41:cola',
      JSON.stringify({
        format: 1,
        touchedAt: at,
        operations: [
          { type: 'route.mark', kind: 'step', itemKey: 'rust-1-1', marked: true, id, at },
        ],
        travelling: { [id]: START + 60 * 60_000 + 60_000 },
      }),
    );
    local.edit('route', (route) => (route.completed = ['rust-1-1']));
    local.edit('route', (route) => (route.completed = []));
    const { operations } = JSON.parse(backing.getItem('taller-v2:41:cola')!);
    expect(operations).toEqual([
      expect.objectContaining({ marked: false, at: new Date(START).toISOString() }),
    ]);
  });
});

describe('what the server answers', () => {
  it('stops on a 401 until the same account signs in again (FR-076)', async () => {
    const { engine, network, clock, local } = await booted();
    network.sends.push(() => ({
      kind: 'failed',
      failure: { kind: 'signed-out' },
    }));
    markStep(local, 'rust-1-1');
    await clock.advance(70_000);
    expect(network.calls.sends).toHaveLength(1);
    expect(engine.state.getState()).toMatchObject({
      status: 'signed-out',
      unsentCount: 1,
    });
    engine.resume();
    await clock.advance(0);
    expect(engine.state.getState().status).toBe('synced');
  });

  it('stops for good on account_mismatch, and says nothing is lost in browser mode', async () => {
    const { engine, network, clock, local } = await booted();
    network.sends.push(() => ({
      kind: 'failed',
      failure: { kind: 'account-mismatch' },
    }));
    markStep(local, 'rust-1-1');
    await clock.advance(2_000);
    markStep(local, 'rust-1-2');
    await clock.advance(70_000);
    expect(network.calls.sends).toHaveLength(1);
    expect(engine.state.getState()).toMatchObject({ accountMismatch: true, lostOnUnload: 0 });
  });

  it('keeps the queue and stops on client_outdated', async () => {
    const { engine, network, clock, local } = await booted();
    network.sends.push(() => ({
      kind: 'failed',
      failure: { kind: 'outdated' },
    }));
    markStep(local, 'rust-1-1');
    await clock.advance(70_000);
    expect(engine.state.getState()).toMatchObject({
      status: 'outdated',
      unsentCount: 1,
    });
    expect(network.calls.sends).toHaveLength(1);
  });

  it('on epoch_mismatch keeps a copy, loads the empty epoch and never resends (FR-075)', async () => {
    const { engine, network, clock, local, backing } = await booted();
    network.sends.push(() => ({
      kind: 'failed',
      failure: { kind: 'epoch-mismatch' },
    }));
    network.reads.push({
      kind: 'photo',
      photo: photoFactory.build({ epoch: 2, resetAt: T1 }),
      etag: null,
    });
    markStep(local, 'rust-1-1');
    local.edit('route', (route) => (route.favorites = ['book']));
    await clock.advance(2_000);
    expect(engine.state.getState()).toMatchObject({
      status: 'synced',
      unsentCount: 0,
      epochChange: {
        resetAt: T1,
        ownReset: false,
        copy: { count: 2, persisted: true },
      },
    });
    expect(local.snapshot.route.completed).toEqual([]);
    expect(JSON.parse(engine.downloadEpochCopy()!.text).operations).toHaveLength(2);
    expect(backing.getItem('taller-v2:41:copia-epoca')).not.toBeNull();
    await clock.advance(70_000);
    expect(network.calls.sends).toHaveLength(1);
  });

  it('keeps a total of rejections, and apart what was acknowledged of it', async () => {
    const { engine, network, clock, local } = await booted();
    const refuse = (envelope: SyncEnvelope): SendOutcome => {
      const answer = upToDate(envelope);
      if (answer.kind !== 'answered') return answer;
      const results = envelope.operations.map((operation) => ({
        id: operation.id,
        status: 'rejected' as const,
        reason: 'unknown_reference',
      }));
      return { ...answer, response: { ...answer.response, results } };
    };
    network.sends.push(refuse, refuse);
    markStep(local, 'rust-1-1');
    await clock.advance(2_000);
    expect(engine.state.getState()).toMatchObject({
      rejectedCount: 1,
      acknowledgedRejections: 0,
      unsentCount: 0,
    });
    expect(local.snapshot.route.completed).toEqual(['rust-1-1']);
    const before = engine.state.getState();

    engine.acknowledgeRejected();
    markStep(local, 'rust-1-2');
    await clock.advance(2_000);

    expect(engine.state.getState()).toMatchObject({
      rejectedCount: 2,
      acknowledgedRejections: 1,
    });
    // The refusal after «Entendido» is still a loss since before it: «Salir» asks about it.
    expect(lostSince(before, engine.state.getState())).toEqual({ reason: 'rejected', count: 1 });
  });

  it('grades a stale answer again with the published content and sends it once more', async () => {
    const { network, clock, local } = await booted();
    network.sends.push((envelope) => {
      const answer = upToDate(envelope);
      if (answer.kind !== 'answered') return answer;
      const results = envelope.operations.map((operation) => ({
        id: operation.id,
        status: 'stale_content' as const,
      }));
      return { ...answer, response: { ...answer.response, results } };
    });
    local.edit(
      'lab',
      (lab) => (lab.records['rust-01'] = { prediction: 2, predictionCorrect: false }),
    );
    await clock.advance(2_000);
    await clock.advance(0);
    expect(network.calls.sends[1].operations).toMatchObject([
      {
        type: 'exercise.prediction',
        exerciseId: 'rust-01',
        answer: 2,
        correct: true,
        contentVersion: CONTENT_VERSION,
      },
    ]);
  });

  it('applies the changes of an answer without enqueueing them back', async () => {
    const { network, clock, local } = await booted();
    network.sends.push((envelope) => {
      const answer = upToDate(envelope);
      if (answer.kind !== 'answered') return answer;
      const changes = areasWith({
        exercises: [
          exerciseRowFactory.build({
            reflection: { text: 'Otro dispositivo', at: T1 },
          }),
        ],
      });
      return { ...answer, response: { ...answer.response, changes } };
    });
    markStep(local, 'rust-1-1');
    await clock.advance(2_000);
    expect(local.snapshot.lab.records['rust-01'].reflection).toBe('Otro dispositivo');
    await clock.advance(10_000);
    expect(network.calls.sends).toHaveLength(1);
  });
});

// A row that lands while a newer change waits stays in the copy: once that change leaves the queue,
// the answer does not bring the row again if the change lost to it.
describe('the fields whose operations left the queue', () => {
  const theirs = exerciseRowFactory.build({
    reflection: { text: 'Del servidor', at: T1 },
    customTest: { text: 'Caso del servidor', at: T1 },
  });

  type Answer = 'applied' | 'rejected';

  function answering(
    statusOf: (operation: Operation) => Answer,
    rows: ExerciseRow[] = [],
    whileItTravels: () => void = () => undefined,
  ) {
    return (envelope: SyncEnvelope): SendOutcome => {
      whileItTravels();
      const answer = upToDate(envelope);
      if (answer.kind !== 'answered') return answer;
      const results = envelope.operations.map((operation) => ({
        id: operation.id,
        status: statusOf(operation),
      }));
      const changes = areasWith({ exercises: rows });
      return { ...answer, response: { ...answer.response, results, changes } };
    };
  }

  // The row of the server arrives while what was typed here is still waiting to leave.
  async function typedBeforeTheRowArrived(typed: { reflection: string; customTest?: string }) {
    const setup = await booted();
    const { network, clock, local } = setup;
    network.sends.push(
      answering(
        () => 'applied',
        [theirs],
        () => local.edit('lab', (lab) => (lab.records['rust-01'] = { ...typed })),
      ),
    );
    markStep(local, 'rust-1-1');
    await clock.advance(2_000);
    expect(local.snapshot.lab.records['rust-01']).toMatchObject(typed);
    return setup;
  }

  it('shows what the server kept when the change sent lost to it', async () => {
    const { network, clock, local } = await typedBeforeTheRowArrived({ reflection: 'Lo mío' });
    await clock.advance(2_000);
    expect(network.calls.sends[1].operations).toMatchObject([{ text: 'Lo mío' }]);
    expect(local.snapshot.lab.records['rust-01'].reflection).toBe('Del servidor');
    await clock.advance(10_000);
    expect(network.calls.sends).toHaveLength(2);
  });

  it('keeps in the stores what the server refused', async () => {
    const { network, clock, local } = await typedBeforeTheRowArrived({ reflection: 'Lo mío' });
    network.sends.push(answering(() => 'rejected'));
    await clock.advance(2_000);
    expect(local.snapshot.lab.records['rust-01'].reflection).toBe('Lo mío');
  });

  it('keeps what was refused even when the same answer brings its row', async () => {
    const { network, clock, local } = await typedBeforeTheRowArrived({ reflection: 'Lo mío' });
    network.sends.push(answering(() => 'rejected', [{ ...theirs, revision: 2 }]));
    await clock.advance(2_000);
    expect(local.snapshot.lab.records['rust-01'].reflection).toBe('Lo mío');
  });

  it('leaves alone the other fields of the row', async () => {
    const { network, clock, local } = await typedBeforeTheRowArrived({
      reflection: 'Lo mío',
      customTest: 'Mi caso',
    });
    network.sends.push(
      answering((operation) => (operation.type === 'exercise.customTest' ? 'rejected' : 'applied')),
    );
    await clock.advance(2_000);
    local.edit('lab', (lab) => (lab.records['rust-01'].reflection = 'Otra'));
    await clock.advance(2_000);
    expect(network.calls.sends[2].operations).toMatchObject([{ text: 'Otra' }]);
    expect(local.snapshot.lab.records['rust-01']).toMatchObject({
      reflection: 'Del servidor',
      customTest: 'Mi caso',
    });
  });

  it('waits for a field that still has a change in the queue', async () => {
    const ahead = '2026-10-28T13:00:00.000Z';
    const { network, clock, local } = await booted();
    network.sends.push(
      answering(
        () => 'applied',
        [exerciseRowFactory.build({ reflection: { text: 'Del servidor', at: ahead } })],
      ),
    );
    markStep(local, 'rust-1-1');
    await clock.advance(2_000);
    const type = (text: string) =>
      local.edit('lab', (lab) => (lab.records['rust-01'].reflection = text));
    network.sends.push(
      answering(
        () => 'applied',
        [],
        () => type('Segundo'),
      ),
    );
    type('Primero');
    await clock.advance(2_000);
    expect(local.snapshot.lab.records['rust-01'].reflection).toBe('Segundo');
  });
});

// The server counts an attempt when its run closes, and nothing the run saves travels back.
describe('a result of the server saved in the lab', () => {
  const resultOf = (attemptId?: number): LabResultV1 => ({
    code: 'fn main() {}',
    success: true,
    stdout: '',
    stderr: '',
    transportError: false,
    tests: [],
    time: START,
    customTest: '',
    customPassed: false,
    ...(attemptId === undefined ? {} : { attemptId }),
  });
  const counted = exerciseRowFactory.build({ attemptCount: 3 });

  function save(local: ReturnType<typeof fakeStores>, result: LabResultV1) {
    local.edit('lab', (lab) => {
      lab.records['rust-01'] = { ...lab.records['rust-01'], result } as LabRecord;
    });
  }

  function countedAnswer(envelope: SyncEnvelope): SendOutcome {
    const answer = upToDate(envelope);
    if (answer.kind !== 'answered') return answer;
    const changes = areasWith({ exercises: [counted] });
    return { ...answer, response: { ...answer.response, changes } };
  }

  it('asks for news with an empty queue and learns the attempts counted', async () => {
    const { engine, network, clock, local } = await booted();
    network.sends.push(countedAnswer);
    save(local, resultOf(1873));
    await clock.advance(0);
    expect(network.calls.sends.map((envelope) => envelope.operations)).toEqual([[]]);
    expect(engine.exerciseSummary('rust-01')?.attemptCount).toBe(3);
  });

  it('asks once for a result, however often the record is saved after it', async () => {
    const { network, clock, local } = await booted();
    save(local, resultOf(1873));
    await clock.advance(0);
    local.edit('lab', (lab) => (lab.records['rust-01'].reflection = 'Entendí'));
    save(local, resultOf(1873));
    await clock.advance(0);
    expect(network.calls.sends).toHaveLength(1);
  });

  it('asks again for the next attempt', async () => {
    const { network, clock, local } = await booted();
    save(local, resultOf(1873));
    await clock.advance(0);
    save(local, resultOf(1874));
    await clock.advance(0);
    expect(network.calls.sends).toHaveLength(2);
  });

  it('asks nothing for a result the server did not number', async () => {
    const { network, clock, local } = await booted();
    save(local, { ...resultOf(), success: false, transportError: true });
    await clock.advance(10_000);
    expect(network.calls.sends).toEqual([]);
  });

  it('makes a single request when there are changes to send too', async () => {
    const { network, clock, local } = await booted();
    local.edit('lab', (lab) => {
      lab.records['rust-01'] = { reflection: 'Entendí', result: resultOf(1873) } as LabRecord;
    });
    await clock.advance(10_000);
    expect(network.calls.sends.map((envelope) => envelope.operations.length)).toEqual([1]);
  });

  it('asks nothing for what «Borrar todo» writes', async () => {
    const { engine, network, clock, local } = await booted();
    engine.beginOwnReset();
    save(local, resultOf(1873));
    await clock.advance(10_000);
    expect(network.calls.sends).toEqual([]);
  });

  it('asks nothing for the rows it writes into the stores itself', async () => {
    const { network, clock, local } = await booted();
    network.sends.push(countedAnswer);
    markStep(local, 'rust-1-1');
    await clock.advance(10_000);
    expect(network.calls.sends).toHaveLength(1);
  });

  it('waits for Retry-After before asking', async () => {
    const { network, clock, local } = await booted();
    network.sends.push(() => ({
      kind: 'failed',
      failure: { kind: 'error', retryAfterSeconds: 30 },
    }));
    markStep(local, 'rust-1-1');
    await clock.advance(2_000);
    save(local, resultOf(1873));
    await clock.advance(29_000);
    expect(network.calls.sends).toHaveLength(1);
    await clock.advance(1_000);
    expect(network.calls.sends).toHaveLength(2);
  });

  it('asks after the request on its way, which may have left before the run closed', async () => {
    const { engine, network, clock, local } = await booted();
    const send = network.transport.sendBatch.bind(network.transport);
    let land = () => {};
    network.transport.sendBatch = async (envelope, userId) => {
      const answer = await send(envelope, userId);
      if (network.calls.sends.length === 1) await new Promise<void>((resolve) => (land = resolve));
      return answer;
    };
    network.sends.push(upToDate, countedAnswer);
    markStep(local, 'rust-1-1');
    await clock.advance(2_000);
    save(local, resultOf(1873));
    await clock.advance(1_000);
    land();
    await clock.advance(0);
    expect(network.calls.sends).toHaveLength(2);
    expect(engine.exerciseSummary('rust-01')?.attemptCount).toBe(3);
  });
});

// A view already open does not follow a change of these: it would show one language and write in the
// other. The copy keeps them for the next boot.
describe('the preferences of another device, with the workshop open', () => {
  const preferences = {
    routeLanguage: { value: 'go', at: T1 },
    focusMinutes: { value: 45, at: T1 },
    labSelected: { rust: { value: 'rust-02', at: T1 }, go: { value: 'go-01', at: T1 } },
    revision: 1,
  } as const;

  function chosenIn(local: ReturnType<typeof fakeStores>) {
    const { route, lab } = local.snapshot;
    return { language: route.language, minutes: route.minutes, selected: lab.selected };
  }

  it('stay out of the stores until the next boot', async () => {
    const { network, clock, local, backing } = await booted();
    const before = structuredClone(chosenIn(local));
    network.sends.push((envelope) => {
      const answer = upToDate(envelope);
      if (answer.kind !== 'answered') return answer;
      const changes = areasWith({ preferences });
      return { ...answer, response: { ...answer.response, changes } };
    });
    markStep(local, 'rust-1-1');
    await clock.advance(10_000);
    expect(chosenIn(local)).toEqual(before);
    expect(network.calls.sends).toHaveLength(1);

    network.reads.push({ kind: 'not-modified' });
    const reopened = createProgressSync({
      transport: network.transport,
      stores: local.stores,
      scheduler: fakeScheduler().scheduler,
      randomFill: countingFill(),
    });
    await reopened.boot(bootOptions({}, backing).options);
    expect(chosenIn(local)).toEqual({
      language: 'go',
      minutes: 45,
      selected: { rust: 'rust-02', go: 'go-01' },
    });
  });

  it('stay as they are when another device deletes everything', async () => {
    const { engine, network, clock, local } = await booted();
    local.edit('route', (route) => {
      route.language = 'go';
      route.minutes = 45;
      route.completed.push('rust-1-1');
    });
    local.edit('lab', (lab) => (lab.selected = { rust: 'rust-02', go: null }));
    await clock.advance(10_000);
    network.sends.push(() => ({ kind: 'failed', failure: { kind: 'epoch-mismatch' } }));
    network.reads.push({
      kind: 'photo',
      photo: photoFactory.build({ epoch: 2, resetAt: T1 }),
      etag: null,
    });
    markStep(local, 'rust-1-2');
    await clock.advance(10_000);
    expect(local.snapshot.route.completed).toEqual([]);
    expect(chosenIn(local)).toEqual({
      language: 'go',
      minutes: 45,
      selected: { rust: 'rust-02', go: null },
    });
    expect(engine.state.getState()).toMatchObject({ unsentCount: 0, status: 'synced' });
    expect(network.calls.sends).toHaveLength(2);
  });

  it('are applied by the boot that finds a new epoch', async () => {
    const { network, local, backing } = await booted();
    network.reads.push({
      kind: 'photo',
      photo: photoFactory.build({ epoch: 2, resetAt: T1, areas: areasWith({ preferences }) }),
      etag: null,
    });
    const reopened = createProgressSync({
      transport: network.transport,
      stores: local.stores,
      scheduler: fakeScheduler().scheduler,
      randomFill: countingFill(),
    });
    const { options } = bootOptions({}, backing);
    options.space.setItem('copia', JSON.stringify({ ...blankCopy(USER_ID), revision: 1 }));
    await reopened.boot(options);
    expect(chosenIn(local)).toMatchObject({ language: 'go', minutes: 45 });
  });
});

describe('a store that drops what it is given', () => {
  // The route store parses on apply and discards what the published content does not have.
  it('does not send the dropped items back as unmarked (FR-005)', async () => {
    const network = fakeTransport();
    const clock = fakeScheduler();
    const local = fakeStores();
    const route = local.stores.route;
    const stores = {
      ...local.stores,
      route: {
        ...route,
        apply: (state: ReturnType<typeof route.read>) =>
          route.apply({ ...state, completed: state.completed.filter((id) => id !== 'rust-1-2') }),
      },
    };
    network.reads.push({
      kind: 'photo',
      etag: null,
      photo: photoFactory.build({
        revision: 5,
        areas: areasWith({
          route: {
            marks: ['rust-1-1', 'rust-1-2'].map((itemKey) => ({
              kind: 'step' as const,
              itemKey,
              marked: true,
              at: T1,
              revision: 5,
            })),
            quiz: [],
            notes: [],
          },
        }),
      }),
    });
    const engine = createProgressSync({
      transport: network.transport,
      stores,
      scheduler: clock.scheduler,
      randomFill: countingFill(),
    });
    await engine.boot(bootOptions().options);
    engine.start();
    markStep(local, 'rust-1-3');
    await clock.advance(2_000);
    expect(network.calls.sends.flatMap((envelope) => envelope.operations)).toMatchObject([
      { itemKey: 'rust-1-3', marked: true },
    ]);
  });
});

describe('after the storage filled up', () => {
  async function blocked() {
    const setup = await booted();
    markStep(setup.local, 'rust-1-1');
    const setItem = setup.backing.setItem;
    setup.backing.setItem = () => {
      throw new DOMException('full', 'QuotaExceededError');
    };
    markStep(setup.local, 'rust-1-2');
    setup.backing.setItem = setItem;
    expect(setup.engine.state.getState().mode).toBe('blocked');
    return setup;
  }
  const leftInBrowser = (backing: Parameters<typeof keysWithPrefix>[0]) =>
    keysWithPrefix(backing, 'taller-v2:41');

  it('«Borrar todo» leaves nothing of the account in the browser (FR-074)', async () => {
    const { engine, network, backing } = await blocked();
    network.reads.push({
      kind: 'photo',
      photo: photoFactory.build({ epoch: 2, resetAt: T1 }),
      etag: null,
    });
    engine.beginOwnReset();
    await engine.afterOwnReset();
    expect(leftInBrowser(backing)).toEqual([]);
  });

  it('«Salir» with discard leaves nothing either (FR-068)', async () => {
    const { engine, backing } = await blocked();
    engine.afterSignOut('discard');
    expect(leftInBrowser(backing)).toEqual([]);
  });

  it('«computadora compartida» clears what the browser still holds (FR-070)', async () => {
    const { engine, backing, shared } = await blocked();
    await engine.enterSharedMode();
    expect(leftInBrowser(backing)).toEqual([]);
    expect(shared).toEqual([true]);
    expect(engine.state.getState().mode).toBe('shared');
  });
});

describe('the copy of an old epoch, as the screens use it', () => {
  async function withEpochNotice() {
    const setup = await booted();
    setup.network.sends.push(() => ({ kind: 'failed', failure: { kind: 'epoch-mismatch' } }));
    setup.network.reads.push({
      kind: 'photo',
      photo: photoFactory.build({ epoch: 2, resetAt: T1 }),
      etag: null,
    });
    markStep(setup.local, 'rust-1-1');
    await setup.clock.advance(2_000);
    return setup;
  }

  it('writes in the file the epoch its operations were made in', async () => {
    const { engine } = await withEpochNotice();
    expect(JSON.parse(engine.downloadEpochCopy()!.text).epoch).toBe(1);
    expect(JSON.parse(engine.downloadUnsent()!.text).epoch).toBe(1);
  });

  it('discardEpochCopy() drops the copy and leaves the notice', async () => {
    const { engine } = await withEpochNotice();
    engine.discardEpochCopy();
    expect(engine.downloadEpochCopy()).toBeNull();
    expect(engine.state.getState().epochChange).toEqual({
      resetAt: T1,
      ownReset: false,
      copy: null,
    });
  });
});

describe('a disabled account (403)', () => {
  it('is not reported as a change of account', async () => {
    const { engine, network, local } = await booted();
    network.sends.push(() => ({ kind: 'failed', failure: { kind: 'disabled' } }));
    markStep(local, 'rust-1-1');
    expect(await engine.flushNow()).toEqual({ kind: 'left', count: 1, reason: 'signed-out' });
  });

  it('stops being «pending»: there is no session to send with', async () => {
    const { engine, network, clock, local } = await booted();
    network.sends.push(() => ({ kind: 'failed', failure: { kind: 'disabled' } }));
    markStep(local, 'rust-1-1');
    await clock.advance(2_000);
    expect(engine.state.getState().status).toBe('signed-out');
    await clock.advance(600_000);
    expect(network.calls.sends).toHaveLength(1);
  });

  it('sends what waited once the account signs in again, enabled by then', async () => {
    const { engine, network, clock, local } = await booted();
    network.sends.push(() => ({ kind: 'failed', failure: { kind: 'disabled' } }));
    markStep(local, 'rust-1-1');
    await clock.advance(2_000);

    engine.resume();
    await clock.advance(2_000);

    expect(network.calls.sends).toHaveLength(2);
    expect(engine.state.getState()).toMatchObject({ status: 'synced', unsentCount: 0 });
  });

  it('does not report «synced» when the photo at boot is refused with it', async () => {
    const network = fakeTransport();
    network.reads.push({ kind: 'failed', failure: { kind: 'disabled' } });
    const engine = createProgressSync({
      transport: network.transport,
      stores: fakeStores().stores,
      scheduler: fakeScheduler().scheduler,
      randomFill: countingFill(),
    });
    await engine.boot(bootOptions().options);
    expect(engine.state.getState().status).toBeNull();
  });
});

describe('importing while a batch is on its way', () => {
  it('asks for the imported rows once it lands', async () => {
    const network = fakeTransport();
    network.reads.push({ kind: 'photo', photo: photoFactory.build(), etag: null });
    let land = (): void => undefined;
    const sendBatch = network.transport.sendBatch.bind(network.transport);
    const transport = {
      ...network.transport,
      sendBatch: async (...args: Parameters<typeof sendBatch>) => {
        const outcome = await sendBatch(...args);
        if (network.calls.sends.length === 1)
          await new Promise<void>((resolve) => (land = resolve));
        return outcome;
      },
    };
    const clock = fakeScheduler();
    const local = fakeStores();
    const engine = createProgressSync({
      transport,
      stores: local.stores,
      scheduler: clock.scheduler,
      randomFill: countingFill(),
    });
    await engine.boot(bootOptions().options);
    engine.start();
    markStep(local, 'rust-1-1');
    await clock.advance(2_000);
    const report = { written: {}, omitted: [], replaced: [], conflicts: [] };
    network.imports.push({ kind: 'imported', report, replayed: false });
    const notice = engine.importFile('{"version":1}');
    await clock.advance(0);
    land();
    expect(await notice).toBe(IMPORTED);
    expect(network.calls.sends.map((envelope) => envelope.operations.length)).toEqual([1, 0]);
  });
});

describe('importing without knowing the epoch', () => {
  it('sends nothing and says the server does not answer', async () => {
    const { engine, network } = await booted({ photo: false });
    expect(await engine.importFile('{"version":1}')).toBe(IMPORT_UNREACHABLE);
    expect(network.calls.imports).toEqual([]);
  });
});

describe('an answer that arrives after «Salir»', () => {
  it.each(['copy', 'no copy'])('writes nothing back to the space (%s)', async (stored) => {
    const { engine, network, clock, local, backing } = await booted();
    network.sends.push((envelope) => {
      engine.afterSignOut('discard');
      return upToDate(envelope);
    });
    if (stored === 'no copy') backing.removeItem('taller-v2:41:copia');
    markStep(local, 'rust-1-1');
    await clock.advance(2_000);
    expect(keysWithPrefix(backing, 'taller-v2:41')).toEqual([]);
  });
});

describe('what the other tabs of the account do', () => {
  const fromAnotherTab = {
    id: '00000000-0000-4000-8000-0000000000aa',
    at: T1,
    type: 'route.mark',
    kind: 'step',
    itemKey: 'rust-1-2',
    marked: true,
  };

  it('moves to memory when another one chose the shared computer, and writes no more', async () => {
    const { engine, local, backing, options } = await booted();
    markStep(local, 'rust-1-1');
    engine.onSharedElsewhere();
    markStep(local, 'rust-1-2');
    options.space.setItem('taller-learning-v1', 'texto de la cuenta');
    expect(keysWithPrefix(backing, 'taller-v2:41')).toEqual([]);
    expect(engine.state.getState()).toMatchObject({ mode: 'shared', unsentCount: 2 });
  });

  it('keeps what the server refused when the space changes later', async () => {
    const { engine, network, clock, local, backing } = await booted();
    network.sends.push((envelope) => {
      const answer = upToDate(envelope);
      if (answer.kind !== 'answered') return answer;
      const results = envelope.operations.map((operation) => ({
        id: operation.id,
        status: 'rejected' as const,
      }));
      const changes = areasWith({
        exercises: [exerciseRowFactory.build({ reflection: { text: 'La de antes', at: T1 } })],
      });
      return { ...answer, response: { ...answer.response, results, changes } };
    });
    local.edit('lab', (lab) => (lab.records['rust-01'] = { reflection: 'Rechazada' }));
    await clock.advance(2_000);
    backing.setItem(
      'taller-v2:41:cola',
      JSON.stringify({ format: 1, touchedAt: T1, operations: [fromAnotherTab] }),
    );

    engine.onSpaceChanged();

    expect(local.snapshot.lab.records['rust-01'].reflection).toBe('Rechazada');
    expect(local.snapshot.route.completed).toEqual(['rust-1-2']);
  });

  it('counts again what is queued when the space changed', async () => {
    const { engine, backing } = await booted();
    backing.setItem(
      'taller-v2:41:cola',
      JSON.stringify({ format: 1, touchedAt: T1, operations: [fromAnotherTab] }),
    );
    engine.onSpaceChanged();
    expect(engine.state.getState().unsentCount).toBe(1);
  });
});

describe('the last attempt the account counted', () => {
  it.each([
    { said: 'the one of the row', lastAttempt: { attemptId: 1873 }, expected: 1873 },
    { said: 'none', lastAttempt: null, expected: null },
  ])('is $said', async ({ lastAttempt, expected }) => {
    const row = exerciseRowFactory.build({ lastAttempt } as Partial<ExerciseRow>);
    const network = fakeTransport();
    const photo = photoFactory.build({ areas: areasWith({ exercises: [row] }) });
    network.reads.push({ kind: 'photo', photo, etag: null });
    const engine = createProgressSync({
      transport: network.transport,
      stores: fakeStores().stores,
      scheduler: fakeScheduler().scheduler,
      randomFill: countingFill(),
    });
    await engine.boot(bootOptions().options);
    expect(engine.exerciseSummary('rust-01')?.lastAttemptId).toBe(expected);
  });
});

// The stores may hold what another tab left there: the rows of the copy plus the queue are the truth.
describe('a boot with changes still queued', () => {
  const queued = (at: string) => ({
    format: 1,
    touchedAt: at,
    operations: [
      {
        id: '00000000-0000-4000-8000-0000000000bb',
        at,
        type: 'exercise.reflection',
        exerciseId: 'rust-01',
        text: 'En la cola',
      },
    ],
  });
  const theirs = exerciseRowFactory.build({ reflection: { text: 'De la cuenta', at: T1 } });

  async function bootedOver(at: string) {
    const network = fakeTransport();
    const photo = photoFactory.build({ areas: areasWith({ exercises: [theirs] }) });
    network.reads.push({ kind: 'photo', photo, etag: null });
    const local = fakeStores();
    local.snapshot.lab.records['rust-01'] = { reflection: 'Vieja, de otra pestaña' };
    const engine = createProgressSync({
      transport: network.transport,
      stores: local.stores,
      scheduler: fakeScheduler().scheduler,
      randomFill: countingFill(),
    });
    const { options } = bootOptions();
    options.space.setItem('cola', JSON.stringify(queued(at)));
    await engine.boot(options);
    return local.snapshot.lab.records['rust-01'].reflection;
  }

  it('shows the queued change when it is newer than the row', async () => {
    expect(await bootedOver('2026-10-28T11:30:00.000Z')).toBe('En la cola');
  });

  it('shows the row when it is newer than the queued change', async () => {
    expect(await bootedOver('2026-10-28T10:00:00.000Z')).toBe('De la cuenta');
  });
});

// A tab that has not heard of a «Borrar todo» shares the queue with the ones that have.
describe('the epoch each queued change was made in', () => {
  const reflection = (id: string, text: string) => ({
    id: `00000000-0000-4000-8000-0000000000${id}`,
    at: T1,
    type: 'exercise.reflection',
    exerciseId: 'rust-01',
    text,
  });
  const before = reflection('c1', 'antes del borrado');
  const after = { ...reflection('c2', 'después'), type: 'exercise.customTest' };
  const queueOf = (epochs: Record<string, number>) =>
    JSON.stringify({ format: 1, touchedAt: T1, operations: [before, after], epochs });
  const newEpoch = () => ({
    kind: 'photo' as const,
    photo: photoFactory.build({ epoch: 2, resetAt: T1 }),
    etag: null,
  });
  const sentIds = (network: ReturnType<typeof fakeTransport>) =>
    network.calls.sends.flatMap((envelope) => envelope.operations.map(({ id }) => id));

  async function bootedWith(storedEpoch: number) {
    const network = fakeTransport();
    const clock = fakeScheduler();
    network.reads.push(newEpoch());
    const engine = createProgressSync({
      transport: network.transport,
      stores: fakeStores().stores,
      scheduler: clock.scheduler,
      randomFill: countingFill(),
    });
    const { options } = bootOptions();
    options.space.setItem('copia', JSON.stringify({ ...blankCopy(USER_ID), epoch: storedEpoch }));
    options.space.setItem('cola', queueOf({ [before.id]: 1, [after.id]: 2 }));
    await engine.boot(options);
    engine.start();
    await clock.advance(10_000);
    return { engine, network };
  }

  it.each([1, 2])(
    'sets aside only what was made before the reset, coming from a copy of epoch %i',
    async (storedEpoch) => {
      const { engine, network } = await bootedWith(storedEpoch);

      expect(sentIds(network)).toEqual([after.id]);
      expect(JSON.parse(engine.downloadEpochCopy()!.text).operations).toMatchObject([
        { id: before.id },
      ]);
    },
  );

  it('is the one of the stored copy when this tab has not heard of it yet', async () => {
    const { network, clock, local, backing } = await booted();
    backing.setItem('taller-v2:41:copia', JSON.stringify({ ...blankCopy(USER_ID), epoch: 3 }));
    markStep(local, 'rust-1-1');

    const stored = JSON.parse(backing.getItem('taller-v2:41:cola')!);
    expect(Object.values(stored.epochs)).toEqual([3]);
    await clock.advance(10_000);
    expect(network.calls.sends.map((envelope) => envelope.epoch)).toEqual([3]);
  });

  it('does not send a change of an epoch this document cannot send in yet', async () => {
    const { engine, network, backing } = await booted();
    backing.setItem('taller-v2:41:cola', queueOf({ [before.id]: 1, [after.id]: 2 }));

    engine.onPageHide();

    expect(network.calls.unloads[0].operations.map(({ id }) => id)).toEqual([before.id]);
  });

  it('keeps the new work when a request of the old epoch is refused after another tab moved', async () => {
    const { engine, network, clock, local, backing } = await booted();
    network.sends.push(() => {
      backing.setItem('taller-v2:41:copia', JSON.stringify({ ...blankCopy(USER_ID), epoch: 2 }));
      backing.setItem('taller-v2:41:cola', queueOf({ [before.id]: 2, [after.id]: 2 }));
      return { kind: 'failed', failure: { kind: 'epoch-mismatch' } };
    });
    markStep(local, 'rust-1-1');
    await clock.advance(30_000);

    expect(sentIds(network).slice(1)).toEqual([before.id, after.id]);
    expect(engine.downloadEpochCopy()).toBeNull();
  });
});

// The views are not open yet: whatever differs by then was not typed by the student.
describe('a difference found while booting', () => {
  it('is not a change to send', async () => {
    const network = fakeTransport();
    const local = fakeStores();
    local.snapshot.route.completed = ['rust-1-1'];
    const read = network.transport.readProgress.bind(network.transport);
    network.transport.readProgress = (...args) => {
      local.snapshot.route.completed = [];
      return read(...args);
    };
    network.reads.push({ kind: 'photo', photo: photoFactory.build(), etag: null });
    const engine = createProgressSync({
      transport: network.transport,
      stores: local.stores,
      scheduler: fakeScheduler().scheduler,
      randomFill: countingFill(),
    });

    await engine.boot(bootOptions().options);

    expect(engine.state.getState().unsentCount).toBe(0);
  });
});

// A request is dated with the clock of when it leaves, so a clock set right before sending moves what
// was typed earlier into the past.
describe('the clock of the device set right with changes still queued', () => {
  const HOUR = 60 * 60_000;

  // `ahead` is how far the server is ahead of the device when it answers.
  async function typedOffline() {
    const setup = await booted();
    const { network, clock, local } = setup;
    const server = { ahead: 3 * HOUR, online: true };
    const answer = (envelope: SyncEnvelope): SendOutcome => {
      network.sends.push(answer);
      const outcome = upToDate(envelope);
      if (!server.online) return { kind: 'failed', failure: { kind: 'offline' } };
      if (outcome.kind !== 'answered') return outcome;
      const serverTime = new Date(Date.parse(envelope.sentAt) + server.ahead).toISOString();
      return { ...outcome, response: { ...outcome.response, serverTime } };
    };
    network.sends.push(answer);
    markStep(local, 'rust-1-1');
    await clock.advance(2_000);
    server.online = false;
    markStep(local, 'rust-1-2');
    const typedAt = clock.scheduler.now();
    await clock.advance(60_000);
    const sendsBefore = network.calls.sends.length;
    const since = () => network.calls.sends.slice(sendsBefore);
    return { ...setup, server, typedAt, since };
  }

  const datesOf = (envelopes: SyncEnvelope[]) =>
    envelopes.map((envelope) => envelope.operations.map(({ at }) => Date.parse(at)));

  it('asks first, and moves what was typed by as much as the clock moved', async () => {
    const { engine, clock, server, typedAt, since } = await typedOffline();
    clock.jump(3 * HOUR);
    Object.assign(server, { ahead: 0, online: true });

    engine.onOnline();
    await clock.advance(10 * 60_000);

    expect(datesOf(since())).toEqual([[], [typedAt + 3 * HOUR]]);
  });

  it('moves nothing when the device only slept', async () => {
    const { engine, clock, server, typedAt, since } = await typedOffline();
    clock.jump(3 * HOUR);
    server.online = true;

    engine.onOnline();
    await clock.advance(10 * 60_000);

    expect(datesOf(since())).toEqual([[], [typedAt]]);
  });

  it('does not ask first for a clock that did not jump', async () => {
    const { engine, clock, server, typedAt, since } = await typedOffline();
    server.online = true;

    engine.onOnline();
    await clock.advance(10 * 60_000);

    expect(datesOf(since())).toEqual([[typedAt]]);
  });

  // The offset measured with a slow network is off by up to half a request.
  it('moves nothing after a short sleep measured over a slow network', async () => {
    const { engine, clock, server, typedAt, since } = await typedOffline();
    clock.jump(150_000);
    Object.assign(server, { ahead: 3 * HOUR - 35_000, online: true });

    engine.onOnline();
    await clock.advance(10 * 60_000);

    expect(datesOf(since())).toEqual([[], [typedAt]]);
  });

  // The wall clock jumped by both; only what the server sees differently was a correction.
  it('moves by what the clock was set when the device also slept', async () => {
    const { engine, clock, server, typedAt, since } = await typedOffline();
    clock.jump(5 * HOUR);
    Object.assign(server, { ahead: 0, online: true });

    engine.onOnline();
    await clock.advance(10 * 60_000);

    expect(datesOf(since())).toEqual([[], [typedAt + 3 * HOUR]]);
  });

  it('moves nothing when the server moved by more than the clock jumped', async () => {
    const { engine, clock, server, typedAt, since } = await typedOffline();
    clock.jump(3 * 60_000);
    Object.assign(server, { ahead: 0, online: true });

    engine.onOnline();
    await clock.advance(10 * 60_000);

    expect(datesOf(since())).toEqual([[], [typedAt]]);
  });

  it('moves nothing when the server never said the time before', async () => {
    const { engine, network, clock, local } = await booted();
    network.sends.push(() => ({ kind: 'failed', failure: { kind: 'offline' } }));
    markStep(local, 'rust-1-1');
    const typedAt = clock.scheduler.now();
    await clock.advance(2_000);
    clock.jump(5 * HOUR);
    network.sends.push((envelope) => {
      const outcome = upToDate(envelope);
      if (outcome.kind !== 'answered') return outcome;
      const serverTime = new Date(Date.parse(envelope.sentAt) + 3 * HOUR).toISOString();
      return { ...outcome, response: { ...outcome.response, serverTime } };
    });

    engine.onOnline();
    await clock.advance(10 * 60_000);

    expect(datesOf(network.calls.sends.slice(-1))).toEqual([[typedAt]]);
  });

  it('does not ask first for a small adjustment of the clock', async () => {
    const { engine, clock, server, typedAt, since } = await typedOffline();
    clock.jump(60_000);
    server.online = true;

    engine.onOnline();
    await clock.advance(10 * 60_000);

    expect(datesOf(since())).toEqual([[typedAt]]);
  });

  it('sends everything on «Salir», the question included', async () => {
    const { engine, clock, server } = await typedOffline();
    clock.jump(3 * HOUR);
    Object.assign(server, { ahead: 0, online: true });

    expect(await engine.flushNow()).toEqual({ kind: 'sent' });
  });

  it('leaves it queued when the page goes away before the question is answered', async () => {
    const { engine, network, clock } = await typedOffline();
    clock.jump(3 * HOUR);

    engine.onPageHide();

    expect(network.calls.unloads).toEqual([]);
  });
});

// In a shared computer the tabs do not see each other's storage: one says there is news.
describe('when another tab says the account has news', () => {
  it('asks at once, with nothing to send', async () => {
    const { engine, network, clock } = await booted();
    engine.onNews();
    await clock.advance(0);
    expect(network.calls.sends.map((envelope) => envelope.operations)).toEqual([[]]);
  });

  it('asks after the request on its way, which may have left before the news', async () => {
    const { engine, network, clock, local } = await booted();
    const send = network.transport.sendBatch.bind(network.transport);
    let land = () => {};
    network.transport.sendBatch = async (envelope, userId) => {
      const answer = await send(envelope, userId);
      if (network.calls.sends.length === 1) await new Promise<void>((resolve) => (land = resolve));
      return answer;
    };
    markStep(local, 'rust-1-1');
    await clock.advance(2_000);
    engine.onNews();
    await clock.advance(1_000);
    land();
    await clock.advance(0);
    expect(network.calls.sends).toHaveLength(2);
  });

  it('waits for Retry-After', async () => {
    const { engine, network, clock, local } = await booted();
    network.sends.push(() => ({
      kind: 'failed',
      failure: { kind: 'error', retryAfterSeconds: 30 },
    }));
    markStep(local, 'rust-1-1');
    await clock.advance(2_000);
    engine.onNews();
    await clock.advance(29_000);
    expect(network.calls.sends).toHaveLength(1);
    await clock.advance(1_000);
    expect(network.calls.sends).toHaveLength(2);
  });

  it('asks nothing before the boot is over', async () => {
    const network = fakeTransport();
    const clock = fakeScheduler();
    const engine = createProgressSync({
      transport: network.transport,
      stores: fakeStores().stores,
      scheduler: clock.scheduler,
      randomFill: countingFill(),
    });
    engine.onNews();
    await clock.advance(10_000);
    expect(network.calls.sends).toEqual([]);
    expect(clock.pending()).toBe(0);
  });
});

// No lock works across tabs here: two of them read the queue, both write it, and one write is lost.
// Each document puts back what it queued and nobody has a reason to have taken.
describe('an operation of this tab that another one wrote over', () => {
  const QUEUE = 'taller-v2:41:cola';
  const COPY = 'taller-v2:41:copia';
  const emptyQueue = JSON.stringify({ format: 1, touchedAt: T1, operations: [] });
  const queuedIn = (backing: EnumerableStorage): Operation[] =>
    JSON.parse(backing.getItem(QUEUE)!).operations;
  const reflect = (local: ReturnType<typeof fakeStores>, text: string) =>
    local.edit('lab', (lab) => (lab.records['rust-01'] = { reflection: text }));

  async function lost(overwrite: (mine: Operation) => unknown = () => null) {
    const setup = await booted();
    reflect(setup.local, 'Lo mío');
    const [mine] = queuedIn(setup.backing);
    const theirs = overwrite(mine);
    setup.backing.setItem(QUEUE, theirs === null ? emptyQueue : JSON.stringify(theirs));
    return { ...setup, mine };
  }

  it('is put back with its id and its date, shown and sent', async () => {
    const { engine, network, clock, local, backing, mine } = await lost();

    engine.onSpaceChanged();

    expect(queuedIn(backing)).toEqual([mine]);
    expect(local.snapshot.lab.records['rust-01'].reflection).toBe('Lo mío');
    await clock.advance(5_000);
    expect(network.calls.sends.map((envelope) => envelope.operations)).toEqual([[mine]]);
  });

  it('is put back before this tab writes the queue again', async () => {
    const { local, backing, mine } = await lost();

    markStep(local, 'rust-1-1');

    expect(queuedIn(backing).map(({ id }) => id)).toContain(mine.id);
  });

  it('is put back before the page goes away', async () => {
    const { engine, network, mine } = await lost();

    engine.onPageHide();

    expect(network.calls.unloads[0].operations).toEqual([mine]);
  });

  const queueWith = (...operations: unknown[]) => ({
    format: 1,
    touchedAt: T1,
    operations,
  });

  it('stays out when a newer change of the field is queued', async () => {
    const newer = (mine: Operation) =>
      queueWith({ ...mine, id: 'newer', at: '2026-10-28T12:00:09.000Z', text: 'Después' });
    const { engine, backing } = await lost(newer);

    engine.onSpaceChanged();

    expect(queuedIn(backing).map(({ id }) => id)).toEqual(['newer']);
  });

  it('comes back beside a newer one when it carries a flag that only grows', async () => {
    const { engine, local, backing } = await booted();
    local.edit('lab', (lab) => (lab.records['rust-01'] = { assisted: true }));
    const [mine] = queuedIn(backing);
    const other = { ...mine, id: 'newer', at: '2026-10-28T12:00:09.000Z' };
    backing.setItem(QUEUE, JSON.stringify(queueWith(other)));

    engine.onSpaceChanged();

    expect(queuedIn(backing).map(({ id }) => id)).toEqual([mine.id, 'newer']);
  });

  it.each([
    { has: 'the field from the same moment', at: '2026-10-28T12:00:00.000Z', queued: 0 },
    { has: 'an older value of the field', at: '2026-10-28T11:00:00.000Z', queued: 1 },
  ])('is judged against the copy: it has $has', async ({ at, queued }) => {
    const { engine, backing } = await booted().then(async (setup) => {
      reflect(setup.local, 'Lo mío');
      const areas = areasWith({
        exercises: [exerciseRowFactory.build({ reflection: { text: 'Lo mío', at } })],
      });
      setup.backing.setItem(COPY, JSON.stringify({ ...blankCopy(USER_ID), revision: 2, areas }));
      setup.backing.setItem(QUEUE, emptyQueue);
      return setup;
    });

    engine.onSpaceChanged();

    expect(queuedIn(backing)).toHaveLength(queued);
  });

  // Gone from the queue while it travels: without it, the newer one would not be dated after it.
  it('is put back while it travels, and the newer one is dated behind it', async () => {
    const { engine, network, clock, local, backing } = await booted();
    const send = network.transport.sendBatch.bind(network.transport);
    let land = () => {};
    network.transport.sendBatch = async (envelope, userId) => {
      const answer = await send(envelope, userId);
      if (network.calls.sends.length === 1) await new Promise<void>((resolve) => (land = resolve));
      return answer;
    };
    reflect(local, 'Primero');
    await clock.advance(2_000);
    const [first] = queuedIn(backing);
    const at = new Date(START + 500).toISOString();
    const newer = { ...first, id: 'newer', at, text: 'Segundo' };
    backing.setItem(QUEUE, JSON.stringify(queueWith(newer)));
    engine.onSpaceChanged();
    expect(queuedIn(backing).map(({ id }) => id)).toEqual([first.id, 'newer']);

    await clock.advance(3_000);
    land();
    await clock.advance(0);

    expect(queuedIn(backing).map((operation) => Date.parse(operation.at))).toEqual([START + 5_000]);
  });

  it('keeps the one typed last, however far ahead the other is dated', async () => {
    const { engine, clock, local, backing } = await booted();
    reflect(local, 'Lo último');
    const [mine] = queuedIn(backing);
    await clock.advance(100);
    const ahead = { ...mine, id: 'older', at: new Date(START + 60_000).toISOString(), text: 'A' };
    backing.setItem(
      QUEUE,
      JSON.stringify({ ...queueWith(ahead), typed: { older: START - 1_000 } }),
    );

    engine.onSpaceChanged();

    expect(queuedIn(backing).map(({ id }) => id)).toEqual(['older', mine.id]);
  });

  it('stays out once this tab saw its answer', async () => {
    const { engine, clock, local, backing } = await booted();
    reflect(local, 'Lo mío');
    await clock.advance(5_000);
    backing.setItem(QUEUE, emptyQueue);

    engine.onSpaceChanged();

    expect(queuedIn(backing)).toEqual([]);
  });

  it('stays out when another tab set it aside for an older epoch', async () => {
    const { engine, backing, mine } = await lost();
    backing.setItem(
      'taller-v2:41:copia-epoca',
      JSON.stringify({ format: 1, epoch: 1, createdAt: T1, operations: [mine] }),
    );

    engine.onSpaceChanged();

    expect(queuedIn(backing)).toEqual([]);
  });

  it('stays out after a «Borrar todo» done elsewhere', async () => {
    const { engine, backing } = await lost();
    backing.setItem(COPY, JSON.stringify({ ...blankCopy(USER_ID), epoch: 2 }));

    engine.onSpaceChanged();

    expect(queuedIn(backing)).toEqual([]);
  });

  it('is not written back over a space that was cleared by signing out', async () => {
    const { engine, local, backing } = await booted();
    reflect(local, 'Lo mío');
    backing.removeItem(QUEUE);
    backing.removeItem(COPY);

    engine.onSpaceChanged();
    engine.onPageHide();

    expect(keysWithPrefix(backing, 'taller-v2:41')).toEqual([]);
  });

  it('is not written back by a later change, after the space was cleared', async () => {
    const { local, backing } = await booted();
    reflect(local, 'Lo mío');
    backing.removeItem(QUEUE);
    backing.removeItem(COPY);

    markStep(local, 'rust-1-1');
    markStep(local, 'rust-1-2');

    expect(queuedIn(backing).map(({ type }) => type)).toEqual(['route.mark', 'route.mark']);
  });

  it('goes to the memory of this tab when another chose the shared computer', async () => {
    const { engine, local, backing } = await booted();
    reflect(local, 'Lo mío');
    backing.removeItem(QUEUE);

    engine.onSharedElsewhere();

    expect(engine.state.getState()).toMatchObject({ mode: 'shared', unsentCount: 1 });
    expect(keysWithPrefix(backing, 'taller-v2:41')).not.toContain(QUEUE);
  });
});

// The copy is what grows with the account; between reading the queue and writing it nothing may
// take longer because of it, or the other tab writes in the gap.
describe('the gap between reading the queue and writing it', () => {
  it('has no read of the copy in it', async () => {
    const { local, backing } = await booted();
    const calls: string[] = [];
    const { getItem, setItem } = backing;
    backing.getItem = (key) => {
      calls.push(`read ${key}`);
      return getItem(key);
    };
    backing.setItem = (key, value) => {
      calls.push(`write ${key}`);
      setItem(key, value);
    };

    markStep(local, 'rust-1-1');

    const written = calls.indexOf('write taller-v2:41:cola');
    const read = calls.lastIndexOf('read taller-v2:41:cola', written);
    expect(read).toBeGreaterThan(-1);
    expect(calls.slice(read, written)).not.toContain('read taller-v2:41:copia');
  });
});

// «Borrar todo» in another tab while a slow request of this one is on its way.
describe('an answer of an epoch already left behind', () => {
  const COPY = 'taller-v2:41:copia';
  const QUEUE = 'taller-v2:41:cola';

  async function answeredAfter(elsewhere: (backing: EnumerableStorage) => void) {
    const setup = await booted();
    const { network, clock, local, backing } = setup;
    network.sends.push((envelope) => {
      elsewhere(backing);
      const answer = upToDate(envelope);
      if (answer.kind !== 'answered') return answer;
      const changes = areasWith({
        exercises: [exerciseRowFactory.build({ reflection: { text: 'Borrado', at: T1 } })],
      });
      return { ...answer, response: { ...answer.response, changes } };
    });
    markStep(local, 'rust-1-1');
    await clock.advance(10_000);
    return setup;
  }

  it('writes nothing of it, once the copy says a newer epoch', async () => {
    const { local, backing } = await answeredAfter((backing) =>
      backing.setItem(COPY, JSON.stringify({ ...blankCopy(USER_ID), epoch: 2 })),
    );

    expect(local.snapshot.lab.records).toEqual({});
    expect(JSON.parse(backing.getItem(COPY)!).epoch).toBe(2);
  });

  it('writes nothing of it, when the other tab has just cleared the space', async () => {
    const { local, backing } = await answeredAfter((backing) => {
      backing.removeItem(COPY);
      backing.removeItem(QUEUE);
    });

    expect(local.snapshot.lab.records).toEqual({});
    expect(keysWithPrefix(backing, 'taller-v2:41')).toEqual([]);
  });
});

// The other tab chose «computadora compartida»; its clearing may be noticed before its choice.
describe('a tab with changes not sent, when another one leaves the browser', () => {
  it('keeps them on screen and takes them to its memory', async () => {
    const { engine, network, clock, local, backing } = await booted();
    network.sends.push((envelope) => {
      const answer = upToDate(envelope);
      if (answer.kind !== 'answered') return answer;
      const changes = areasWith({
        exercises: [exerciseRowFactory.build({ reflection: { text: 'La vieja', at: T1 } })],
      });
      return { ...answer, response: { ...answer.response, changes } };
    });
    markStep(local, 'rust-1-1');
    await clock.advance(2_000);
    local.edit('lab', (lab) => (lab.records['rust-01'] = { reflection: 'La nueva' }));
    for (const key of keysWithPrefix(backing, 'taller-v2:41')) backing.removeItem(key);

    engine.onSpaceChanged();
    expect(local.snapshot.lab.records['rust-01'].reflection).toBe('La nueva');
    engine.onSharedElsewhere();

    expect(engine.state.getState()).toMatchObject({ mode: 'shared', unsentCount: 1 });
    expect(local.snapshot.lab.records['rust-01'].reflection).toBe('La nueva');
  });
});

// Every tab sees the queue; three of them sending each change would be three requests.
describe('who sends what is queued', () => {
  const QUEUE = 'taller-v2:41:cola';
  const theirs = {
    id: '00000000-0000-4000-8000-0000000000dd',
    at: '2026-10-28T12:00:00.000Z',
    type: 'route.mark',
    kind: 'step',
    itemKey: 'rust-1-2',
    marked: true,
  };
  const queue = JSON.stringify({ format: 1, touchedAt: T1, operations: [theirs] });

  it('leaves to the other tab what it queued, and sends it 15 s later as a backup', async () => {
    const { engine, network, clock, backing } = await booted();
    backing.setItem(QUEUE, queue);
    engine.onSpaceChanged();

    await clock.advance(14_999);
    expect(network.calls.sends).toEqual([]);
    await clock.advance(1);
    expect(network.calls.sends.map((envelope) => envelope.operations)).toEqual([[theirs]]);
  });

  it('counts those 15 s from the last change of the other tab', async () => {
    const { engine, network, clock, backing } = await booted();
    backing.setItem(QUEUE, queue);
    engine.onSpaceChanged();
    await clock.advance(10_000);
    const next = { ...theirs, id: 'next', itemKey: 'rust-1-1' };
    backing.setItem(
      QUEUE,
      JSON.stringify({ format: 1, touchedAt: T1, operations: [theirs, next] }),
    );
    engine.onSpaceChanged();

    await clock.advance(14_999);
    expect(network.calls.sends).toEqual([]);
    await clock.advance(1);
    expect(network.calls.sends[0].operations).toHaveLength(2);
  });

  it('sends nothing for it when the other tab did in time', async () => {
    const { engine, network, clock, backing } = await booted();
    backing.setItem(QUEUE, queue);
    engine.onSpaceChanged();
    await clock.advance(5_000);
    backing.setItem(QUEUE, JSON.stringify({ format: 1, touchedAt: T1, operations: [] }));
    engine.onSpaceChanged();

    await clock.advance(60_000);

    expect(network.calls.sends).toEqual([]);
  });

  it('sends its own change at once even with one of another waiting', async () => {
    const { engine, network, clock, local, backing } = await booted();
    backing.setItem(QUEUE, queue);
    engine.onSpaceChanged();
    markStep(local, 'rust-1-1');

    await clock.advance(2_000);

    expect(network.calls.sends[0].operations).toMatchObject([{ itemKey: 'rust-1-1' }]);
  });

  it('sends what another tab queued of a field before its own later change of it', async () => {
    const { engine, network, clock, local, backing } = await booted();
    const older = {
      id: theirs.id,
      at: theirs.at,
      type: 'route.note',
      language: 'rust',
      field: 'next',
      body: 'a',
    };
    backing.setItem(QUEUE, JSON.stringify({ format: 1, touchedAt: T1, operations: [older] }));
    engine.onSpaceChanged();
    network.sends.push(() => ({ kind: 'failed', failure: { kind: 'offline' } }));
    backing.setItem(
      QUEUE,
      JSON.stringify({
        format: 1,
        touchedAt: T1,
        operations: [older],
        travelling: {
          [older.id]: clock.scheduler.now() + 30_000,
        },
      }),
    );
    local.edit('route', (route) => (route.notes.rust.next = 'ab'));

    await clock.advance(2_000);

    expect(network.calls.sends[0].operations).toMatchObject([{ body: 'a' }, { body: 'ab' }]);
  });

  it('does not send it either as the page goes away', async () => {
    const { engine, network, backing } = await booted();
    backing.setItem(QUEUE, queue);
    engine.onSpaceChanged();

    engine.onPageHide();

    expect(network.calls.unloads).toEqual([]);
  });

  it('sends everything before «Salir»', async () => {
    const { engine, network, backing } = await booted();
    backing.setItem(QUEUE, queue);
    engine.onSpaceChanged();

    expect(await engine.flushNow()).toEqual({ kind: 'sent' });
    expect(network.calls.sends.at(-1)?.operations).toEqual([theirs]);
  });
});

// A newer version of the workshop queued it, and this one is running again.
describe('an operation of a kind this version does not know', () => {
  const unknown = {
    id: '00000000-0000-4000-8000-0000000000ee',
    at: '2026-10-28T12:00:00.000Z',
    type: 'future.thing',
    thingId: 'x',
  };

  it('stays queued and is left alone, and the rest goes on', async () => {
    const network = fakeTransport();
    network.reads.push({ kind: 'photo', photo: photoFactory.build(), etag: null });
    const clock = fakeScheduler();
    const local = fakeStores();
    const engine = createProgressSync({
      transport: network.transport,
      stores: local.stores,
      scheduler: clock.scheduler,
      randomFill: countingFill(),
    });
    const { options, backing } = bootOptions();
    options.space.setItem(
      'cola',
      JSON.stringify({ format: 1, touchedAt: T1, operations: [unknown] }),
    );

    await engine.boot(options);
    engine.start();
    markStep(local, 'rust-1-1');
    await clock.advance(60_000);

    expect(engine.state.getState()).toMatchObject({
      mode: 'browser',
      status: 'synced',
      unsentCount: 0,
    });
    expect(network.calls.sends.flatMap((envelope) => envelope.operations)).toMatchObject([
      { itemKey: 'rust-1-1' },
    ]);
    expect(JSON.parse(backing.getItem('taller-v2:41:cola')!).operations).toEqual([unknown]);
  });
});

// The other tab writes on each keystroke, and looking costs more the more the account holds.
describe('a burst of notices from another tab', () => {
  it('looks at the first one at once and at the rest together, 100 ms later', async () => {
    const { engine, clock, backing } = await booted();
    const look = vi.fn();
    engine.state.subscribe(look);
    const write = (revision: number) =>
      backing.setItem('taller-v2:41:copia', JSON.stringify({ ...blankCopy(USER_ID), revision }));
    write(1);
    engine.onSpaceChanged();
    const once = look.mock.calls.length;
    for (const revision of [2, 3, 4]) {
      write(revision);
      engine.onSpaceChanged();
    }
    expect(look.mock.calls.length).toBe(once);

    await clock.advance(100);

    expect(look.mock.calls.length).toBe(2 * once);
  });
});

// A tab that had not heard of the newer copy can write its older one over it.
describe('an old copy written over a newer one', () => {
  it('is put right by the next answer of a tab that knows more', async () => {
    const { engine, network, clock, local, backing } = await booted();
    network.sends.push((envelope) => {
      const answer = upToDate(envelope);
      if (answer.kind !== 'answered') return answer;
      return { ...answer, response: { ...answer.response, revision: 5 } };
    });
    markStep(local, 'rust-1-1');
    await clock.advance(2_000);
    backing.setItem('taller-v2:41:copia', JSON.stringify({ ...blankCopy(USER_ID), revision: 3 }));

    engine.onNews();
    await clock.advance(1_000);

    expect(network.calls.sends.at(-1)?.knownRevision).toBe(5);
    expect(JSON.parse(backing.getItem('taller-v2:41:copia')!).revision).toBe(5);
  });
});

describe('before the boot', () => {
  const unbooted = () =>
    createProgressSync({
      transport: fakeTransport().transport,
      stores: fakeStores().stores,
      scheduler: fakeScheduler().scheduler,
      randomFill: countingFill(),
    });

  it('ignores a page that gets hidden', () => {
    expect(() => unbooted().onHidden()).not.toThrow();
  });

  it('ignores the discard of a copy and of a notice it does not have yet', () => {
    const engine = unbooted();
    expect(() => engine.discardEpochCopy()).not.toThrow();
    expect(() => engine.dismissEpochChange()).not.toThrow();
  });

  it('has nothing to download', () => {
    const engine = unbooted();
    expect(engine.downloadUnsent()).toBeNull();
    expect(engine.downloadEpochCopy()).toBeNull();
  });
});

describe('the wait for the photo at boot (R8)', () => {
  // A server that never answers: the read ends when the engine gives up on it.
  function silentBoot(backing = createMemoryStorage()) {
    const clock = fakeScheduler();
    const engine = createProgressSync({
      transport: {
        ...fakeTransport().transport,
        readProgress: (_etag, signal) =>
          new Promise((resolve) => {
            signal.addEventListener('abort', () =>
              resolve({ kind: 'failed', failure: { kind: 'offline' } }),
            );
          }),
      },
      stores: fakeStores().stores,
      scheduler: clock.scheduler,
      randomFill: countingFill(),
    });
    let booted = false;
    void engine.boot(bootOptions({}, backing).options).then(() => (booted = true));
    return { clock, isBooted: () => booted };
  }

  const storedCopy = () => {
    const backing = createMemoryStorage();
    backing.setItem(
      'taller-v2:41:copia',
      JSON.stringify({
        format: 1,
        userId: 41,
        epoch: 1,
        revision: 3,
        contentVersion: CONTENT_VERSION,
        etag: 'W/"a"',
        resetAt: null,
        clockOffsetMs: 0,
        areas: emptyAreas(),
      }),
    );
    return backing;
  };

  it.each([
    { stored: 'with a stored copy', backing: storedCopy, waitMs: 3_000 },
    { stored: 'without one', backing: createMemoryStorage, waitMs: 10_000 },
  ])('gives up after $waitMs ms $stored', async ({ backing, waitMs }) => {
    const { clock, isBooted } = silentBoot(backing());
    await clock.advance(waitMs - 1);
    expect(isBooted()).toBe(false);
    await clock.advance(1);
    expect(isBooted()).toBe(true);
  });
});

describe('signing out (FR-068)', () => {
  it('flushNow sends everything, or tells what was left and why', async () => {
    const { engine, network, local } = await booted();
    markStep(local, 'rust-1-1');
    expect(await engine.flushNow()).toEqual({ kind: 'sent' });
    network.sends.push(() => ({
      kind: 'failed',
      failure: { kind: 'offline' },
    }));
    markStep(local, 'rust-1-2');
    expect(await engine.flushNow()).toEqual({
      kind: 'left',
      count: 1,
      reason: 'offline',
    });
  });

  it('discard clears the space of the account; keep leaves the queue for 30 days', async () => {
    const first = await booted();
    first.backing.setItem('taller-learning-v1', 'v1 de otra persona');
    first.engine.afterSignOut('discard');
    expect(keysWithPrefix(first.backing, '')).toEqual(['taller-learning-v1']);
    const second = await booted();
    second.network.sends.push(() => ({
      kind: 'failed',
      failure: { kind: 'offline' },
    }));
    markStep(second.local, 'rust-1-1');
    second.engine.afterSignOut('keep');
    expect(JSON.parse(second.backing.getItem('taller-v2:41:cola')!).operations).toHaveLength(1);
  });
});

// Nobody chose to discard: only what already reached the server may go.
describe('«Salir» without a choice to discard', () => {
  it('leaves nothing of the account in the browser when everything was sent', async () => {
    const { engine, network, clock, local, backing, options } = await booted();
    backing.setItem('taller-learning-v1', 'v1 de otra persona');
    options.space.setItem('taller-learning-v1', 'texto de la cuenta');
    markStep(local, 'rust-1-1');
    await clock.advance(2_000);
    engine.afterSignOut('keep');
    markStep(local, 'rust-1-2');
    options.space.setItem('taller-learning-v1', 'lo que la vista guarda al irse');
    await clock.advance(60_000);
    expect(keysWithPrefix(backing, '')).toEqual(['taller-learning-v1']);
    expect(network.calls.sends).toHaveLength(1);
  });

  it('keeps what was written while the sign-out travelled', async () => {
    const { engine, local, backing, options } = await booted();
    markStep(local, 'rust-1-1');
    await engine.flushNow();
    markStep(local, 'rust-1-2');
    options.space.setItem('taller-learning-v1', 'texto de la cuenta');
    engine.afterSignOut('keep');
    expect(JSON.parse(backing.getItem('taller-v2:41:cola')!).operations).toMatchObject([
      { itemKey: 'rust-1-2' },
    ]);
    expect(options.space.getItem('taller-learning-v1')).toBe('texto de la cuenta');
  });
});

describe('a change after «Salir»', () => {
  it('writes nothing back into a discarded space (FR-068)', async () => {
    const { engine, clock, network, local, backing } = await booted();
    engine.afterSignOut('discard');
    markStep(local, 'rust-1-1');
    await clock.advance(60_000);
    expect(keysWithPrefix(backing, '')).toEqual([]);
    expect(network.calls.sends).toEqual([]);
  });

  it('leaves nothing of what the stores write after a discard in the browser (FR-068)', async () => {
    const { engine, options, backing } = await booted();
    options.space.setItem('taller-learning-v1', 'texto de la cuenta');
    engine.afterSignOut('discard');
    options.space.setItem('taller-learning-v1', 'lo que la vista guarda al irse');
    expect(keysWithPrefix(backing, '')).toEqual([]);
  });

  it('keeps queuing what changes over a queue that was kept, without sending it', async () => {
    const { engine, clock, network, local, backing } = await booted();
    markStep(local, 'rust-1-1');
    engine.afterSignOut('keep');
    markStep(local, 'rust-1-2');
    await clock.advance(60_000);
    expect(JSON.parse(backing.getItem('taller-v2:41:cola')!).operations).toHaveLength(2);
    expect(network.calls.sends).toEqual([]);
  });

  it('counts nothing as lost on unload once the queue is discarded', async () => {
    const { engine, local } = await booted();
    await engine.enterSharedMode();
    markStep(local, 'rust-1-1');
    engine.afterSignOut('discard');
    markStep(local, 'rust-1-2');
    expect(engine.state.getState()).toMatchObject({ unsentCount: 0, lostOnUnload: 0 });
  });
});

describe('what «Salir» leaves behind', () => {
  it('dates a kept queue with the moment of leaving, so its 30 days start there', async () => {
    const { engine, network, clock, local, backing } = await booted();
    network.sends.push(() => ({ kind: 'failed', failure: { kind: 'offline' } }));
    markStep(local, 'rust-1-1');
    await clock.advance(2_000);
    await clock.advance(1_000);
    engine.afterSignOut('keep');
    expect(JSON.parse(backing.getItem('taller-v2:41:cola')!).touchedAt).toBe(
      new Date(START + 3_000).toISOString(),
    );
  });

  it('forgets the copy of an old epoch held in memory on discard', async () => {
    const { engine, network, clock, local } = await booted();
    await engine.enterSharedMode();
    network.sends.push(() => ({ kind: 'failed', failure: { kind: 'epoch-mismatch' } }));
    network.reads.push({ kind: 'photo', photo: photoFactory.build({ epoch: 2 }), etag: null });
    markStep(local, 'rust-1-1');
    await clock.advance(2_000);
    expect(engine.downloadEpochCopy()).not.toBeNull();
    engine.afterSignOut('discard');
    expect(engine.downloadEpochCopy()).toBeNull();
    expect(engine.downloadUnsent()).toBeNull();
  });
});

describe('the page is hidden or goes away (FR-063)', () => {
  it('sends the queue at once when hidden', async () => {
    const { engine, network, clock, local } = await booted();
    markStep(local, 'rust-1-1');
    engine.onHidden();
    await clock.advance(0);
    expect(network.calls.sends).toHaveLength(1);
  });

  it('sends on pagehide what fits in a keepalive request, and keeps the queue', async () => {
    const { engine, network, local } = await booted();
    local.edit('lab', (lab) => {
      lab.records['rust-01'] = { ...lab.records['rust-01'], reflection: 'a'.repeat(9_000) };
    });
    local.edit('route', (route) => {
      route.notes.rust = { learned: 'b'.repeat(19_000), next: 'c'.repeat(19_000) };
      route.notes.go = { learned: 'd'.repeat(19_000), next: '' };
    });
    engine.onPageHide();
    const [unload] = network.calls.unloads;
    expect(JSON.stringify(unload).length).toBeLessThanOrEqual(61_440);
    expect(unload.operations.length).toBeGreaterThan(0);
    expect(unload.operations.length).toBeLessThan(engine.state.getState().unsentCount);
  });

  it('sends nothing on pagehide without a queue, or after «Salir»', async () => {
    const { engine, network, local } = await booted();
    engine.onPageHide();
    markStep(local, 'rust-1-1');
    engine.afterSignOut('keep');
    engine.onPageHide();
    expect(network.calls.unloads).toEqual([]);
  });
});

describe('«Salir» while a batch that will fail is on its way', () => {
  it('tells what was left without making another request wait', async () => {
    const { engine, network, clock, local } = await booted();
    const send = network.transport.sendBatch.bind(network.transport);
    let requests = 0;
    network.transport.sendBatch = async (...args) => {
      requests += 1;
      await new Promise<void>((resolve) => clock.scheduler.setTimeout(resolve, 60_000));
      return send(...args);
    };
    network.sends.push(() => ({ kind: 'failed', failure: { kind: 'offline' } }));
    markStep(local, 'rust-1-1');
    await clock.advance(2_000);
    const flushed = engine.flushNow();
    await clock.advance(60_000);
    expect(await flushed).toEqual({ kind: 'left', count: 1, reason: 'offline' });
    expect(requests).toBe(1);
  });
});

describe('«Salir» while news that will not come are asked for', () => {
  it('has nothing left to send: it goes on', async () => {
    const { engine, network, clock } = await booted();
    const send = network.transport.sendBatch.bind(network.transport);
    network.transport.sendBatch = async (...args) => {
      await new Promise<void>((resolve) => clock.scheduler.setTimeout(resolve, 60_000));
      return send(...args);
    };
    network.sends.push(() => ({ kind: 'failed', failure: { kind: 'offline' } }));
    await clock.advance(90_000);
    engine.onVisible();
    const flushed = engine.flushNow();
    await clock.advance(60_000);
    expect(await flushed).toEqual({ kind: 'sent' });
    expect(engine.state.getState().status).toBe('offline');
  });
});

describe('shared computer (FR-070, amended by F11-Q5)', () => {
  it('clears the space at once, remembers the choice and keeps the queue in memory', async () => {
    const { engine, network, local, backing, shared } = await booted();
    network.sends.push(() => ({
      kind: 'failed',
      failure: { kind: 'offline' },
    }));
    markStep(local, 'rust-1-1');
    await engine.enterSharedMode();
    expect(keysWithPrefix(backing, 'taller-v2:')).toEqual([]);
    expect(shared).toEqual([true]);
    expect(engine.state.getState()).toMatchObject({
      mode: 'shared',
      unsentCount: 1,
      lostOnUnload: 1,
    });
    expect(JSON.parse(engine.downloadUnsent()!.text).operations).toHaveLength(1);
  });
});

describe('importing (FR-072, FR-073)', () => {
  const candidate: V1Candidate = {
    texts: { route: '{"version":1,"completed":["rust-1-1"]}' },
    summary: { solvedCount: 0, lastResultAt: null },
  };
  const report = {
    written: { routeMarks: 1 },
    omitted: [],
    replaced: [],
    conflicts: [],
  };

  it('offers the v1, imports it on a yes and archives the keys', async () => {
    const network = fakeTransport();
    network.reads.push({
      kind: 'photo',
      photo: photoFactory.build(),
      etag: null,
    });
    network.imports.push({ kind: 'imported', report, replayed: false });
    const engine = createProgressSync({
      transport: network.transport,
      stores: fakeStores().stores,
      scheduler: fakeScheduler().scheduler,
      randomFill: countingFill(),
    });
    const { options, backing } = bootOptions();
    backing.setItem(V1_KEYS.route, candidate.texts.route!);
    await engine.boot({ ...options, v1: { ...options.v1, candidate } });
    expect(engine.state.getState().importQuestion).toEqual({
      source: 'storage',
      summary: candidate.summary,
      stage: 'offer',
    });
    expect(network.calls.imports).toEqual([]);
    await engine.answerImport(true);
    expect(network.calls.imports[0]).toMatchObject({
      source: 'storage',
      confirm: false,
      epoch: 1,
    });
    expect(engine.state.getState()).toMatchObject({
      importQuestion: null,
      lastImport: report,
      importNotice: IMPORTED,
    });
    expect(backing.getItem(V1_KEYS.route)).toBeNull();
    expect(backing.getItem('taller-v1-importado:41')).not.toBeNull();
  });

  it('asks again on import_needs_confirmation and resends with confirm and the same importId', async () => {
    const { engine, network } = await booted();
    network.imports.push(
      { kind: 'failed', failure: { kind: 'needs-confirmation' } },
      { kind: 'imported', report, replayed: false },
    );
    const notice = engine.importFile('{"version":1,"completed":[]}');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(engine.state.getState().importQuestion).toMatchObject({
      source: 'export',
      stage: 'confirm',
    });
    await engine.answerImport(true);
    expect(await notice).toBe(IMPORTED);
    expect(network.calls.imports.map((body) => [body.importId, body.confirm])).toEqual([
      [network.calls.imports[0].importId, false],
      [network.calls.imports[0].importId, true],
    ]);
  });

  it('answers no without importing', async () => {
    const { engine, network } = await booted();
    network.imports.push({
      kind: 'failed',
      failure: { kind: 'needs-confirmation' },
    });
    const notice = engine.importFile('{"version":1}');
    await new Promise((resolve) => setTimeout(resolve, 0));
    await engine.answerImport(false);
    expect(await notice).toBe(NOT_IMPORTED);
    expect(network.calls.imports).toHaveLength(1);
  });

  it('refuses a second import or reset while one is running (F8-Q3)', async () => {
    const { engine, network } = await booted();
    network.imports.push({
      kind: 'failed',
      failure: { kind: 'needs-confirmation' },
    });
    const first = engine.importFile('{"version":1}');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(engine.state.getState().busy).toBe('import');
    expect(await engine.importFile('{"version":1}')).toBe(BUSY);
    expect(
      await engine.exclusive(
        'reset',
        async () => 'reset',
        () => BUSY,
      ),
    ).toBe(BUSY);
    await engine.answerImport(false);
    await first;
    expect(engine.state.getState().busy).toBeNull();
  });
});

describe('an import whose outcome is unknown', () => {
  const candidate: V1Candidate = {
    texts: { route: '{"version":1,"completed":["rust-1-1"]}' },
    summary: { solvedCount: 0, lastResultAt: null },
  };

  async function importedV1With(failure: SyncFailure) {
    const network = fakeTransport();
    network.reads.push({ kind: 'photo', photo: photoFactory.build(), etag: null });
    network.imports.push({ kind: 'failed', failure });
    const engine = createProgressSync({
      transport: network.transport,
      stores: fakeStores().stores,
      scheduler: fakeScheduler().scheduler,
      randomFill: countingFill(),
    });
    const { options, backing } = bootOptions();
    backing.setItem(V1_KEYS.route, candidate.texts.route!);
    await engine.boot({ ...options, v1: { ...options.v1, candidate } });
    await engine.answerImport(true);
    await new Promise((resolve) => setTimeout(resolve, 0));
    return { engine, network, backing };
  }

  it.each<SyncFailure>([{ kind: 'offline' }, { kind: 'error', retryAfterSeconds: null }])(
    'keeps the v1 from other accounts and asks for news (%o)',
    async (failure) => {
      const { network, backing } = await importedV1With(failure);
      expect(readV1Candidate(backing, V1_KEYS, 7)).toBeNull();
      expect(backing.getItem(V1_KEYS.route)).toBe(candidate.texts.route);
      expect(network.calls.sends.map((envelope) => envelope.operations)).toEqual([[]]);
    },
  );

  it('asks for news too after a file, without marking the v1 of the browser', async () => {
    const { engine, network, backing } = await booted();
    backing.setItem(V1_KEYS.route, candidate.texts.route!);
    network.imports.push({ kind: 'failed', failure: { kind: 'offline' } });
    expect(await engine.importFile('{"version":1}')).toBe(IMPORT_UNREACHABLE);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(network.calls.sends).toHaveLength(1);
    expect(readV1Candidate(backing, V1_KEYS, 7)).not.toBeNull();
  });
});

describe('what an import learns about the account', () => {
  it('loads the new epoch when the import is refused for the old one', async () => {
    const { engine, network } = await booted();
    network.imports.push({ kind: 'failed', failure: { kind: 'epoch-mismatch' } });
    network.reads.push({ kind: 'photo', photo: photoFactory.build({ epoch: 2 }), etag: null });
    await engine.importFile('{"version":1}');
    expect(network.calls.reads).toHaveLength(2);
    expect(engine.state.getState().status).toBe('synced');
  });

  it('says a file that is not JSON cannot be read, and sends nothing', async () => {
    const { engine, network } = await booted();
    expect(await engine.importFile('no es JSON')).toBe(IMPORT_UNREADABLE);
    expect(engine.state.getState()).toMatchObject({
      importNotice: IMPORT_UNREADABLE,
      busy: null,
    });
    expect(network.calls.imports).toEqual([]);
  });

  async function importRefusedWith(failure: SyncFailure) {
    const setup = await booted();
    setup.network.imports.push({ kind: 'failed', failure });
    await setup.engine.importFile('{"version":1}');
    markStep(setup.local, 'rust-1-1');
    await setup.clock.advance(60_000);
    return setup;
  }

  it('stops sending on a disabled account', async () => {
    const { network } = await importRefusedWith({ kind: 'disabled' });
    expect(network.calls.sends).toEqual([]);
  });

  it.each([
    { kind: 'outdated', status: 'outdated' },
    { kind: 'signed-out', status: 'signed-out' },
  ] as const)('stops sending and reports «$status»', async ({ kind, status }) => {
    const { engine, network } = await importRefusedWith({ kind });
    expect(engine.state.getState().status).toBe(status);
    expect(network.calls.sends).toEqual([]);
  });

  it('reports another account', async () => {
    const { engine, network } = await importRefusedWith({ kind: 'account-mismatch' });
    expect(engine.state.getState().accountMismatch).not.toBeNull();
    expect(network.calls.sends).toEqual([]);
  });
});

// The mark goes in before the copy leaves: a tab closed meanwhile never learns what happened.
describe('the mark of the v1 around its import', () => {
  const MARK = 'taller-v1-importado-marca';
  const ROUTE = '{"version":1,"completed":["rust-1-1"]}';
  const candidate: V1Candidate = {
    texts: { route: ROUTE },
    summary: { solvedCount: 0, lastResultAt: null },
  };
  const imported = {
    kind: 'imported',
    report: { written: {}, omitted: [], replaced: [], conflicts: [] },
    replayed: false,
  } as const;
  const NOT_APPLIED: SyncFailure[] = [
    { kind: 'refused', message: 'm', retryAfterSeconds: null },
    { kind: 'too-large' },
    { kind: 'needs-confirmation' },
    { kind: 'signed-out' },
    { kind: 'account-mismatch' },
    { kind: 'epoch-mismatch' },
    { kind: 'outdated' },
    { kind: 'disabled' },
  ];

  async function offeredV1(earlierMark?: string, markFits = true) {
    const network = fakeTransport();
    network.reads.push({ kind: 'photo', photo: photoFactory.build(), etag: null });
    const engine = createProgressSync({
      transport: network.transport,
      stores: fakeStores().stores,
      scheduler: fakeScheduler().scheduler,
      randomFill: countingFill(),
    });
    const { options, backing } = bootOptions();
    backing.setItem(V1_KEYS.route, ROUTE);
    if (earlierMark !== undefined) backing.setItem(MARK, earlierMark);
    if (!markFits) {
      const write = backing.setItem;
      backing.setItem = (key, value) => {
        if (key === MARK) throw new Error('QuotaExceededError');
        write(key, value);
      };
    }
    await engine.boot({ ...options, v1: { ...options.v1, candidate } });
    return { engine, network, backing };
  }

  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

  it('keeps the v1 from another account when the tab dies with the import on its way', async () => {
    const { engine, network, backing } = await offeredV1();
    network.transport.importProgress = () => new Promise(() => undefined);
    void engine.answerImport(true);
    await settle();
    expect(readV1Candidate(backing, V1_KEYS, 7)).toBeNull();
    expect(readV1Candidate(backing, V1_KEYS, 41)).not.toBeNull();
  });

  it.each(NOT_APPLIED)(
    'leaves no mark after a refusal that applied nothing (%o)',
    async (failure) => {
      const { engine, network, backing } = await offeredV1();
      network.imports.push({ kind: 'failed', failure });
      void engine.answerImport(true);
      await settle();
      expect(backing.getItem(MARK)).toBeNull();
      expect(backing.getItem(V1_KEYS.route)).toBe(ROUTE);
    },
  );

  it('marks again before resending what the student confirmed', async () => {
    const { engine, network, backing } = await offeredV1();
    const marks: (string | null)[] = [];
    const send = network.transport.importProgress.bind(network.transport);
    network.transport.importProgress = (...args) => {
      marks.push(backing.getItem(MARK));
      return send(...args);
    };
    network.imports.push(
      { kind: 'failed', failure: { kind: 'needs-confirmation' } },
      { kind: 'failed', failure: { kind: 'offline' } },
    );
    const answered = engine.answerImport(true);
    await settle();
    await engine.answerImport(true);
    await answered;
    const { importId } = network.calls.imports[0];
    const marked = `{"userId":41,"imports":["${importId}"]}`;
    expect(marks).toEqual([marked, marked]);
    expect(backing.getItem(MARK)).toBe(marked);
  });

  it('leaves no mark when what the student confirmed is refused too', async () => {
    const { engine, network, backing } = await offeredV1();
    network.imports.push(
      { kind: 'failed', failure: { kind: 'needs-confirmation' } },
      { kind: 'failed', failure: { kind: 'too-large' } },
    );
    const answered = engine.answerImport(true);
    await settle();
    await engine.answerImport(true);
    await answered;
    expect(backing.getItem(MARK)).toBeNull();
  });

  // Another tab of the same account, over the same browser storage.
  async function secondDocument(backing: EnumerableStorage) {
    const network = fakeTransport();
    network.reads.push({ kind: 'photo', photo: photoFactory.build(), etag: null });
    const fill = countingFill();
    const engine = createProgressSync({
      transport: network.transport,
      stores: fakeStores().stores,
      scheduler: fakeScheduler().scheduler,
      randomFill: (bytes) => {
        fill(bytes);
        bytes[0] = 0xbb;
        return bytes;
      },
    });
    const { options } = bootOptions({}, backing);
    await engine.boot({ ...options, v1: { ...options.v1, candidate } });
    return { engine, network };
  }

  const refusal: ImportOutcome = {
    kind: 'failed',
    failure: { kind: 'refused', message: 'm', retryAfterSeconds: 60 },
  };

  it.each<[string, ImportOutcome]>([
    ['imported it', imported],
    ['never heard back', { kind: 'failed', failure: { kind: 'offline' } }],
  ])(
    'keeps the mark when the tab that wrote it is refused after another one %s',
    async (_, other) => {
      const first = await offeredV1();
      const second = await secondDocument(first.backing);
      let refuse = () => {};
      first.network.transport.importProgress = () =>
        new Promise((resolve) => (refuse = () => resolve(refusal)));
      const firstAnswer = first.engine.answerImport(true);
      await settle();
      second.network.imports.push(other);
      await second.engine.answerImport(true);
      refuse();
      await firstAnswer;
      first.backing.setItem(V1_KEYS.route, ROUTE);
      expect(readV1Candidate(first.backing, V1_KEYS, 7)).toBeNull();
    },
  );

  it.each(['{"userId":7}', '{"userId":41}'])(
    'never removes a mark that was there before (%s)',
    async (earlier) => {
      for (const failure of [...NOT_APPLIED, { kind: 'offline' } as const]) {
        const { engine, network, backing } = await offeredV1(earlier);
        network.imports.push({ kind: 'failed', failure });
        void engine.answerImport(true);
        await settle();
        expect(backing.getItem(MARK)).toBe(earlier);
      }
      const { engine, network, backing } = await offeredV1(earlier);
      network.imports.push(imported);
      await engine.answerImport(true);
      expect(backing.getItem(MARK)).toBe(earlier);
    },
  );

  it('does not send a v1 that another account took while the question was open', async () => {
    const { engine, network, backing } = await offeredV1();
    backing.setItem(MARK, '{"userId":7}');
    await engine.answerImport(true);
    expect(network.calls.imports).toEqual([]);
    expect(engine.state.getState()).toMatchObject({
      importQuestion: null,
      importNotice: NOT_IMPORTED,
      busy: null,
    });
    expect(backing.getItem(MARK)).toBe('{"userId":7}');
  });

  it('does not resend either when another account took it before the confirmation', async () => {
    const { engine, network, backing } = await offeredV1();
    network.imports.push({ kind: 'failed', failure: { kind: 'needs-confirmation' } });
    const answered = engine.answerImport(true);
    await settle();
    backing.setItem(MARK, '{"userId":7}');
    await engine.answerImport(true);
    await answered;
    expect(network.calls.imports).toHaveLength(1);
    expect(engine.state.getState().importNotice).toBe(NOT_IMPORTED);
  });

  it('imports all the same when the storage takes no mark', async () => {
    const { engine, network, backing } = await offeredV1(undefined, false);
    network.imports.push(imported);
    await engine.answerImport(true);
    expect(engine.state.getState().importNotice).toBe(IMPORTED);
    expect(backing.getItem(V1_KEYS.route)).toBeNull();
  });
});

describe('«Borrar todo» of this tab', () => {
  it('enqueues nothing while the stores are cleared and leaves no epoch notice (F13 L6)', async () => {
    const { engine, network, clock, local } = await booted();
    markStep(local, 'rust-1-1');
    await clock.advance(2_000);
    network.reads.push({
      kind: 'photo',
      photo: photoFactory.build({ epoch: 2, resetAt: T1, areas: emptyAreas() }),
      etag: null,
    });
    engine.beginOwnReset();
    local.edit('route', (route) => (route.completed = []));
    await engine.afterOwnReset();
    await clock.advance(70_000);
    expect(network.calls.sends).toHaveLength(1);
    expect(engine.state.getState()).toMatchObject({
      epochChange: null,
      status: 'synced',
      unsentCount: 0,
    });
    expect(engine.exerciseSummary('rust-01')).toBeNull();
  });
});

describe("«Borrar todo» of this tab, from the server's confirmation", () => {
  const newEpoch = () => ({
    kind: 'photo' as const,
    photo: photoFactory.build({ epoch: 2, resetAt: T1 }),
    etag: null,
  });

  it('writes nothing of an answer that was on its way', async () => {
    const { engine, network, clock, local } = await booted();
    const send = network.transport.sendBatch.bind(network.transport);
    let land = () => {};
    network.transport.sendBatch = async (envelope, userId) => {
      const answer = await send(envelope, userId);
      await new Promise<void>((resolve) => (land = resolve));
      return answer;
    };
    network.sends.push((envelope) => {
      const answer = upToDate(envelope);
      if (answer.kind !== 'answered') return answer;
      const changes = areasWith({
        exercises: [exerciseRowFactory.build({ reflection: { text: 'De antes', at: T1 } })],
      });
      return { ...answer, response: { ...answer.response, changes } };
    });
    markStep(local, 'rust-1-1');
    await clock.advance(2_000);
    engine.beginOwnReset();
    local.edit('route', (route) => (route.completed = []));
    land();
    await clock.advance(0);
    expect(local.snapshot.lab.records).toEqual({});
  });

  it('enqueues nothing of what was cleared without a notification', async () => {
    const { engine, network, clock, local } = await booted();
    markStep(local, 'rust-1-1');
    await clock.advance(2_000);
    network.reads.push(newEpoch());
    engine.beginOwnReset();
    local.snapshot.route.completed = [];
    await engine.afterOwnReset();
    await clock.advance(10_000);
    expect(network.calls.sends).toHaveLength(1);
    expect(engine.state.getState().unsentCount).toBe(0);
  });

  it('does nothing at its end when the server never confirmed', async () => {
    const { engine, network, local } = await booted();
    markStep(local, 'rust-1-1');
    await engine.afterOwnReset();
    expect(network.calls.reads).toHaveLength(1);
    expect(engine.state.getState().unsentCount).toBe(1);
  });

  // The server moved the epoch before it answered, and a batch already on its way learned it first.
  it('keeps what is written after it, when the epoch was found moved while it waited', async () => {
    const { engine, network, clock, local } = await booted();
    network.sends.push(() => ({ kind: 'failed', failure: { kind: 'epoch-mismatch' } }));
    markStep(local, 'rust-1-1');
    await clock.advance(2_000);
    engine.beginOwnReset();
    local.edit('route', (route) => (route.completed = []));
    await engine.afterOwnReset();
    markStep(local, 'rust-1-2');
    network.reads.push(newEpoch());
    await clock.advance(60_000);
    expect(network.calls.sends.at(-1)?.operations).toMatchObject([{ itemKey: 'rust-1-2' }]);
    expect(engine.downloadEpochCopy()).toBeNull();
    expect(engine.state.getState().epochChange).toBeNull();
  });
});

describe('Review Focus', () => {
  it('two tabs of one account share the queue and a change never reuses an id on its way', async () => {
    const network = fakeTransport();
    network.reads.push(
      { kind: 'photo', photo: photoFactory.build(), etag: null },
      { kind: 'photo', photo: photoFactory.build(), etag: null },
    );
    const clock = fakeScheduler();
    const local = fakeStores();
    const { options, backing } = bootOptions();
    const tabA = createProgressSync({
      transport: network.transport,
      stores: local.stores,
      scheduler: clock.scheduler,
      randomFill: countingFill(),
    });
    await tabA.boot(options);
    tabA.start();
    const otherFill = countingFill();
    const tabB = createProgressSync({
      transport: network.transport,
      stores: fakeStores().stores,
      scheduler: clock.scheduler,
      randomFill: (bytes) => {
        otherFill(bytes);
        bytes[0] = 0xbb;
        return bytes;
      },
    });
    await tabB.boot(bootOptions({}, backing).options);
    local.edit('route', (route) => (route.notes.rust.next = 'a'));
    const flushB = tabB.flushNow();
    local.edit('route', (route) => (route.notes.rust.next = 'ab'));
    await flushB;
    await clock.advance(2_000);
    // Sending one again as it was is harmless (the server answers «duplicate»); its id with another
    // content is what it refuses.
    const sent = network.calls.sends.flatMap((envelope) => envelope.operations);
    const contents = new Set(sent.map((operation) => JSON.stringify(operation)));
    expect(contents.size).toBe(new Set(sent.map((operation) => operation.id)).size);
    expect(network.calls.sends.at(-1)?.operations.at(-1)).toMatchObject({
      type: 'route.note',
      body: 'ab',
    });
  });

  it('moves the queue to memory and reports blocked when writing the space fails, without losing it', async () => {
    const network = fakeTransport();
    network.reads.push({
      kind: 'photo',
      photo: photoFactory.build(),
      etag: null,
    });
    network.sends.push(() => ({
      kind: 'failed',
      failure: { kind: 'offline' },
    }));
    const local = fakeStores();
    const clock = fakeScheduler();
    const { options, backing } = bootOptions();
    const engine = createProgressSync({
      transport: network.transport,
      stores: local.stores,
      scheduler: clock.scheduler,
      randomFill: countingFill(),
    });
    await engine.boot(options);
    engine.start();
    backing.setItem = () => {
      throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
    };
    markStep(local, 'rust-1-1');
    expect(engine.state.getState()).toMatchObject({
      mode: 'blocked',
      unsentCount: 1,
      lostOnUnload: 1,
    });
    await clock.advance(2_000 + 5_000);
    expect(network.calls.sends.at(-1)?.operations).toMatchObject([{ itemKey: 'rust-1-1' }]);
  });

  it('keeps in the copy the rows an older content does not know, and writes them once it does', async () => {
    const unknownRow = exerciseRowFactory.build({
      exerciseId: 'rust-77',
      reflection: { text: 'Del contenido nuevo', at: T1 },
    });
    const network = fakeTransport();
    network.reads.push(
      {
        kind: 'photo',
        photo: photoFactory.build({
          areas: areasWith({ exercises: [unknownRow] }),
        }),
        etag: 'W/"a"',
      },
      { kind: 'not-modified' },
    );
    const { options, backing } = bootOptions();
    const first = fakeStores();
    await createProgressSync({
      transport: network.transport,
      stores: first.stores,
      scheduler: fakeScheduler().scheduler,
      randomFill: countingFill(),
    }).boot(options);
    expect(first.snapshot.lab.records['rust-77']).toBeUndefined();
    const newerContext = {
      ...options.context,
      knowsExercise: (id: string) => id === 'rust-77' || options.context.knowsExercise(id),
    };
    const second = fakeStores();
    await createProgressSync({
      transport: network.transport,
      stores: second.stores,
      scheduler: fakeScheduler().scheduler,
      randomFill: countingFill(),
    }).boot(bootOptions({ context: newerContext }, backing).options);
    expect(second.snapshot.lab.records['rust-77'].reflection).toBe('Del contenido nuevo');
  });
});

describe('«Salir» while something new is written', () => {
  function writingDuringEachSend(
    setup: Awaited<ReturnType<typeof booted>>,
    times: number,
    sent = 0,
  ): void {
    if (sent === times) return;
    setup.network.sends.push((envelope) => {
      markStep(setup.local, `rust-meanwhile-${sent}`);
      writingDuringEachSend(setup, times, sent + 1);
      return upToDate(envelope);
    });
  }

  it('goes on sending while what was waiting keeps leaving', async () => {
    const setup = await booted();
    writingDuringEachSend(setup, 1);
    markStep(setup.local, 'rust-1-1');
    expect(await setup.engine.flushNow()).toEqual({ kind: 'sent' });
    expect(setup.network.calls.sends).toHaveLength(2);
  });

  it('gives up after a few more requests when the writing does not stop', async () => {
    const setup = await booted();
    writingDuringEachSend(setup, 50);
    markStep(setup.local, 'rust-1-1');
    const outcome = await setup.engine.flushNow();
    expect(outcome).toEqual({ kind: 'left', count: 1, reason: 'still-writing' });
    expect(setup.network.calls.sends).toHaveLength(6);
  });
});

describe('what the server accepted', () => {
  it.each([
    ['applied', 1],
    ['duplicate', 1],
    ['rejected', 0],
    ['uuid_reused', 0],
    ['stale_content', 0],
  ] as const)('counts an operation answered «%s» as %i', async (status, counted) => {
    const { engine, network, local } = await booted();
    network.sends.push((envelope) => {
      const outcome = upToDate(envelope);
      if (outcome.kind !== 'answered') return outcome;
      const results = envelope.operations.map(({ id }) => ({ id, status }));
      return { ...outcome, response: { ...outcome.response, results } };
    });
    markStep(local, 'rust-1-1');
    expect(engine.state.getState().acceptedCount).toBe(0);
    await engine.flushNow();
    expect(engine.state.getState().acceptedCount).toBe(counted);
  });
});
