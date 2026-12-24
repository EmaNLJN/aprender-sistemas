import { cloneJson } from '../../../shared/lib/clone-json';
import type {
  ImportOutcome,
  ReadOutcome,
  SendOutcome,
  SyncEnvelope,
  SyncTransport,
} from '../api/sync-transport';
import { createMemoryStorage, createSpaceStorage, type EnumerableStorage } from './account-space';
import type { BootOptions, ProgressStores, Scheduler } from './create-progress-sync';
import { blankSnapshot, progressContext } from './progress-context.fixture';
import { AREA_NAMES, type ProgressAreaName, type ProgressSnapshot } from './progress-snapshot';
import { emptyAreas } from './server-rows';
import type { ImportBody, V1Candidate } from './v1-import';
import type { FillRandom } from './uuid-v4';

export const USER_ID = 41;
export const START = Date.UTC(2026, 9, 28, 12);
// The engine receives the keys, so these are not the real v1 ones (R1 of the seams guard).
export const V1_KEYS = {
  route: 'v1-route',
  lab: 'v1-lab',
  campaign: 'v1-campaign',
  systems: 'v1-systems',
} as const;

export function upToDate(envelope: SyncEnvelope): SendOutcome {
  return {
    kind: 'answered',
    response: {
      epoch: envelope.epoch,
      revision: envelope.knownRevision + (envelope.operations.length > 0 ? 1 : 0),
      serverTime: envelope.sentAt,
      contentVersion: progressContext.contentVersion,
      results: envelope.operations.map((operation) => ({
        id: operation.id,
        status: 'applied' as const,
      })),
      full: false,
      changes: emptyAreas(),
    },
  };
}

export function fakeTransport() {
  const reads: ReadOutcome[] = [];
  const sends: ((envelope: SyncEnvelope) => SendOutcome)[] = [];
  const imports: ImportOutcome[] = [];
  const calls = {
    reads: [] as (string | null)[],
    sends: [] as SyncEnvelope[],
    imports: [] as ImportBody[],
    unloads: [] as SyncEnvelope[],
  };
  const transport: SyncTransport = {
    readProgress: async (etag) => {
      calls.reads.push(etag);
      return reads.shift() ?? { kind: 'failed', failure: { kind: 'offline' } };
    },
    sendBatch: async (envelope) => {
      calls.sends.push(envelope);
      return (sends.shift() ?? upToDate)(envelope);
    },
    sendOnUnload: (envelope) => {
      calls.unloads.push(envelope);
    },
    importProgress: async (body) => {
      calls.imports.push(body);
      return imports.shift() ?? { kind: 'failed', failure: { kind: 'offline' } };
    },
  };
  return { transport, calls, reads, sends, imports };
}

const realTick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

export function fakeScheduler() {
  let now = START;
  // Does not move when the clock of the device is set.
  let elapsed = 0;
  let sequence = 0;
  let timers: { id: number; at: number; run: () => void }[] = [];
  const scheduler: Scheduler = {
    now: () => now,
    monotonic: () => elapsed,
    setTimeout(run, delayMs) {
      sequence += 1;
      timers.push({ id: sequence, at: now + delayMs, run });
      return sequence;
    },
    clearTimeout(handle) {
      timers = timers.filter((timer) => timer.id !== handle);
    },
  };
  async function advance(milliseconds: number): Promise<void> {
    const end = now + milliseconds;
    let idleTicks = 0;
    while (idleTicks < 5) {
      await realTick();
      const due = timers.filter((timer) => timer.at <= end).sort((a, b) => a.at - b.at)[0];
      if (due === undefined) {
        idleTicks += 1;
        continue;
      }
      idleTicks = 0;
      timers = timers.filter((timer) => timer !== due);
      elapsed += due.at - now;
      now = due.at;
      due.run();
    }
    elapsed += end - now;
    now = end;
  }
  // The wall clock moves without time passing: the device was set right, or it slept.
  function jump(milliseconds: number): void {
    now += milliseconds;
    timers = timers.map((timer) => ({ ...timer, at: timer.at + milliseconds }));
  }
  return { scheduler, advance, jump, pending: () => timers.length };
}

export function fakeStores(initial: ProgressSnapshot = blankSnapshot()) {
  const snapshot = cloneJson(initial);
  const listeners = new Map<ProgressAreaName, Set<() => void>>(
    AREA_NAMES.map((area) => [area, new Set()]),
  );
  const notify = (area: ProgressAreaName): void =>
    listeners.get(area)?.forEach((listener) => listener());
  const storeOf = <A extends ProgressAreaName>(area: A) => ({
    read: () => cloneJson(snapshot[area]),
    apply: (state: ProgressSnapshot[A]) => {
      snapshot[area] = cloneJson(state);
      notify(area);
    },
    subscribe: (listener: () => void) => {
      listeners.get(area)?.add(listener);
      return () => listeners.get(area)?.delete(listener);
    },
  });
  const stores: ProgressStores = {
    route: storeOf('route'),
    lab: storeOf('lab'),
    campaign: storeOf('campaign'),
    systems: storeOf('systems'),
  };
  function edit<A extends ProgressAreaName>(
    area: A,
    change: (state: ProgressSnapshot[A]) => void,
  ): void {
    change(snapshot[area]);
    notify(area);
  }
  return { stores, snapshot, edit };
}

export function countingFill(): FillRandom {
  let next = 0;
  return (bytes) => {
    next += 1;
    bytes.fill(0);
    new DataView(bytes.buffer).setUint32(12, next);
    return bytes;
  };
}

export function bootOptions(
  overrides: Partial<BootOptions> = {},
  backing: EnumerableStorage = createMemoryStorage(),
) {
  const shared: boolean[] = [];
  const options: BootOptions = {
    userId: USER_ID,
    mode: 'browser',
    space: createSpaceStorage(USER_ID, backing),
    context: progressContext,
    v1: {
      candidate: null as V1Candidate | null,
      keys: V1_KEYS,
      parsers: {
        route: (raw) => raw,
        lab: (raw) => raw,
        campaign: (raw) => raw,
        systems: (raw) => raw,
      },
      storage: backing,
    },
    createMemory: createMemoryStorage,
    rememberSharedMode: (on) => shared.push(on),
    ...overrides,
  };
  return { options, backing, shared };
}
