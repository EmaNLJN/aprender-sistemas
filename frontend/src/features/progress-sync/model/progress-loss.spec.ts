import { describe, expect, it } from 'vitest';
import type { SyncEnvelope } from '../api/sync-transport';
import { createProgressSync } from './create-progress-sync';
import type { Operation } from './operations';
import { CONTENT_VERSION } from './progress-context.fixture';
import {
  bootOptions,
  countingFill,
  fakeScheduler,
  fakeStores,
  fakeTransport,
  upToDate,
} from './progress-sync.fixture';
import { photoFactory } from './server-rows.factory';

const T1 = '2026-10-28T11:00:00.000Z';
const NEWER_CONTENT = 'fedcba9876543210fedcba9876543210';

function engineWith(network = fakeTransport()) {
  const clock = fakeScheduler();
  const local = fakeStores();
  const engine = createProgressSync({
    transport: network.transport,
    stores: local.stores,
    scheduler: clock.scheduler,
    randomFill: countingFill(),
  });
  return { engine, network, clock, local };
}

async function booted() {
  const setup = engineWith();
  setup.network.reads.push({ kind: 'photo', photo: photoFactory.build(), etag: null });
  const { options, backing } = bootOptions();
  await setup.engine.boot(options);
  setup.engine.start();
  return { ...setup, backing };
}

function markStep(local: ReturnType<typeof fakeStores>, stepId: string): void {
  local.edit('route', (route) => {
    route.completed.push(stepId);
  });
}

function itemKeysIn(operations: readonly Operation[]): string[] {
  return operations.map((operation) => ('itemKey' in operation ? operation.itemKey : ''));
}

const epochMismatch = () => ({
  kind: 'failed' as const,
  failure: { kind: 'epoch-mismatch' as const },
});

const emptyEpoch = (epoch: number) => ({
  kind: 'photo' as const,
  photo: photoFactory.build({ epoch, resetAt: T1 }),
  etag: null,
});

function staleAnswer(envelope: SyncEnvelope) {
  const answer = upToDate(envelope);
  if (answer.kind !== 'answered') return answer;
  const results = envelope.operations.map((operation) => ({
    id: operation.id,
    status: 'stale_content' as const,
  }));
  return { ...answer, response: { ...answer.response, results } };
}

function predict(local: ReturnType<typeof fakeStores>, prediction: number): void {
  local.edit('lab', (lab) => {
    lab.records['rust-01'] = { prediction, predictionCorrect: false };
  });
}

function storedQueue(answers: {
  operations?: readonly Operation[];
  deferred?: readonly Operation[];
}): string {
  return JSON.stringify({ format: 1, touchedAt: T1, operations: [], deferred: [], ...answers });
}

const deferredPrediction: Operation = {
  id: 'deferred-1',
  at: T1,
  type: 'exercise.prediction',
  exerciseId: 'rust-01',
  answer: 2,
  correct: false,
  contentVersion: 'ffffffffffffffffffffffffffffffff',
};

describe('the copy of an old epoch (FR-071, FR-075)', () => {
  it('keeps the first changes when the new photo fails and more are made meanwhile', async () => {
    const { engine, network, clock, local } = await booted();
    network.sends.push(epochMismatch);
    markStep(local, 'rust-1-1');
    await clock.advance(2_000);
    markStep(local, 'rust-1-2');
    network.reads.push(emptyEpoch(2));
    await clock.advance(5_000);
    expect(itemKeysIn(JSON.parse(engine.downloadEpochCopy()!.text).operations)).toEqual([
      'rust-1-1',
      'rust-1-2',
    ]);
  });

  it('adds to the copy another tab left instead of replacing it', async () => {
    const { engine, network, clock, local, backing } = await booted();
    const fromOtherTab = { ...deferredPrediction, id: 'other-tab' };
    backing.setItem(
      'taller-v2:41:copia-epoca',
      JSON.stringify({ format: 1, epoch: 1, createdAt: T1, operations: [fromOtherTab] }),
    );
    network.sends.push(epochMismatch);
    network.reads.push(emptyEpoch(2));
    markStep(local, 'rust-1-1');
    await clock.advance(2_000);
    expect(JSON.parse(engine.downloadEpochCopy()!.text).operations).toHaveLength(2);
  });

  it('leaves the stored queue alone when the copy cannot be written', async () => {
    const { engine, network, clock, local, backing } = await booted();
    const setItem = backing.setItem;
    backing.setItem = (key, value) => {
      if (key.endsWith(':copia-epoca')) throw new DOMException('full', 'QuotaExceededError');
      setItem(key, value);
    };
    network.sends.push(epochMismatch);
    network.reads.push(emptyEpoch(2));
    markStep(local, 'rust-1-1');
    await clock.advance(2_000);
    expect(itemKeysIn(JSON.parse(backing.getItem('taller-v2:41:cola')!).operations)).toEqual([
      'rust-1-1',
    ]);
    expect(engine.state.getState()).toMatchObject({
      mode: 'blocked',
      epochChange: { copy: { count: 1, persisted: false } },
    });
  });

  it.each(['discard', 'shared'])('does not drop the copy another tab left (%s)', async (path) => {
    const { engine, backing } = await booted();
    const fromOtherTab = { ...deferredPrediction, id: 'other-tab' };
    backing.setItem(
      'taller-v2:41:copia-epoca',
      JSON.stringify({ format: 1, epoch: 1, createdAt: T1, operations: [fromOtherTab] }),
    );
    if (path === 'discard') engine.afterSignOut('discard');
    else await engine.enterSharedMode();
    expect(JSON.parse(engine.downloadEpochCopy()!.text).operations).toHaveLength(1);
  });

  it('remembers a new epoch with an empty photo across reloads', async () => {
    const { engine, network } = engineWith();
    network.reads.push(emptyEpoch(2));
    const { options, backing } = bootOptions();
    await engine.boot(options);
    expect(JSON.parse(backing.getItem('taller-v2:41:copia')!)).toMatchObject({ epoch: 2 });
  });
});

describe('«Borrar todo» of this tab without the new photo', () => {
  it('sends in the new epoch what was changed after the reset', async () => {
    const { engine, network, clock, local } = await booted();
    await engine.withoutEnqueuing(async () => {});
    await engine.afterOwnReset();
    markStep(local, 'rust-1-1');
    network.reads.push(emptyEpoch(2));
    await clock.advance(10_000);
    expect(network.calls.sends.map((envelope) => envelope.epoch)).toEqual([2]);
    expect(itemKeysIn(network.calls.sends[0].operations)).toEqual(['rust-1-1']);
    expect(local.snapshot.route.completed).toEqual(['rust-1-1']);
    expect(engine.downloadEpochCopy()).toBeNull();
    expect(engine.state.getState()).toMatchObject({ status: 'synced', unsentCount: 0 });
  });
});

describe('grading a stale answer again (FR-007, FR-064)', () => {
  it('does not replace a newer answer made while the old one was on its way', async () => {
    const { network, clock, local } = await booted();
    network.sends.push((envelope) => {
      predict(local, 0);
      return staleAnswer(envelope);
    });
    predict(local, 2);
    // The newer answer leaves after its own pause, like any change (R7).
    await clock.advance(4_000);
    expect(network.calls.sends[1].operations).toMatchObject([{ answer: 0 }]);
  });

  it('forgets a deferred answer once the question is answered again', async () => {
    const { network, clock, local, backing } = await booted();
    network.sends.push((envelope) => {
      const answer = staleAnswer(envelope);
      if (answer.kind !== 'answered') return answer;
      return { ...answer, response: { ...answer.response, contentVersion: NEWER_CONTENT } };
    });
    predict(local, 2);
    await clock.advance(2_000);
    expect(JSON.parse(backing.getItem('taller-v2:41:cola')!).deferred).toHaveLength(1);
    predict(local, 0);
    expect(JSON.parse(backing.getItem('taller-v2:41:cola')!).deferred).toEqual([]);
  });

  async function bootedWithDeferred(serverContent: string) {
    const setup = engineWith();
    setup.network.reads.push({
      kind: 'photo',
      photo: photoFactory.build({ contentVersion: serverContent }),
      etag: null,
    });
    const { options, backing } = bootOptions();
    backing.setItem('taller-v2:41:cola', storedQueue({ deferred: [deferredPrediction] }));
    await setup.engine.boot(options);
    return JSON.parse(backing.getItem('taller-v2:41:cola')!);
  }

  it('keeps it deferred while the document is older than the server content', async () => {
    const queue = await bootedWithDeferred(NEWER_CONTENT);
    expect(queue.deferred).toHaveLength(1);
    expect(queue.operations).toEqual([]);
  });

  it('grades it at boot once the document has the server content', async () => {
    const queue = await bootedWithDeferred(CONTENT_VERSION);
    expect(queue.deferred).toEqual([]);
    expect(queue.operations).toMatchObject([{ answer: 2, correct: true }]);
  });
});
