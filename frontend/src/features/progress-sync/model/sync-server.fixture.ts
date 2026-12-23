// The server rules the engine depends on, in memory: the clock of FR-002, last-writer-wins by field,
// the registry of operation ids, the epoch of «Borrar todo» and the validator of the photo. It keeps
// only reflections, predictions, drafts and route marks, which is what the specs write.
import type { ReadOutcome, SendOutcome, SyncEnvelope, SyncTransport } from '../api/sync-transport';
import type { Scheduler } from './create-progress-sync';
import type { Operation } from './operations';
import { CONTENT_VERSION } from './progress-context.fixture';
import { emptyAreas, type ExerciseRow, type ProgressAreas, type RouteMarkRow } from './server-rows';
import { exerciseRowFactory } from './server-rows.factory';
import { USER_ID } from './progress-sync.fixture';

interface Written {
  readonly changed: boolean;
  readonly stale?: boolean;
}

interface Stored {
  exercises: Map<string, ExerciseRow>;
  marks: Map<string, RouteMarkRow>;
}

const emptyStored = (): Stored => ({ exercises: new Map(), marks: new Map() });

const wins = (storedAt: string | null, incomingAt: string): boolean =>
  storedAt === null || incomingAt >= storedAt;

export function createSyncServer(now: () => number) {
  let head = { epoch: 1, revision: 0, resetAt: null as string | null };
  let contentVersion = CONTENT_VERSION;
  let stored = emptyStored();
  const registry = new Map<string, string>();
  const iso = (ms: number): string => new Date(ms).toISOString();

  const rowOf = (exerciseId: string): ExerciseRow =>
    stored.exercises.get(exerciseId) ?? exerciseRowFactory.build({ exerciseId, revision: 0 });

  function writeExercise(operation: Operation, at: string, revision: number): Written {
    if (operation.type === 'exercise.reflection') {
      const row = rowOf(operation.exerciseId);
      if (row.reflection !== null && !wins(row.reflection.at, at)) return { changed: false };
      const reflection = { text: operation.text, at };
      stored.exercises.set(operation.exerciseId, { ...row, reflection, revision });
      return { changed: true };
    }
    if (operation.type === 'exercise.prediction') {
      const stale = operation.contentVersion !== contentVersion;
      let row = rowOf(operation.exerciseId);
      let changed = false;
      if (row.prediction === null || wins(row.prediction.at, at)) {
        row = { ...row, prediction: { answer: operation.answer, at } };
        changed = true;
      }
      if (!stale && operation.correct && !row.predictionCorrect.value) {
        row = { ...row, predictionCorrect: { value: true, at } };
        changed = true;
      }
      if (changed) stored.exercises.set(operation.exerciseId, { ...row, revision });
      return { changed, stale };
    }
    return { changed: false };
  }

  function write(operation: Operation, at: string, revision: number): Written {
    if (operation.type !== 'route.mark') return writeExercise(operation, at, revision);
    const { kind, itemKey, marked } = operation;
    const key = `${kind}|${itemKey}`;
    const current = stored.marks.get(key);
    if (current !== undefined && !wins(current.at, at)) return { changed: false };
    stored.marks.set(key, { kind, itemKey, marked, at, revision });
    return { changed: true };
  }

  function areas(since: number): ProgressAreas {
    const newer = <R extends { readonly revision: number }>(rows: Map<string, R>): R[] =>
      [...rows.values()].filter((row) => row.revision > since);
    const empty = emptyAreas();
    return structuredClone({
      ...empty,
      exercises: newer(stored.exercises),
      route: { ...empty.route, marks: newer(stored.marks) },
    });
  }

  function sync(envelope: SyncEnvelope): SendOutcome {
    if (envelope.epoch !== head.epoch) {
      return { kind: 'failed', failure: { kind: 'epoch-mismatch' } };
    }
    const received = now();
    const offset = received - Date.parse(envelope.sentAt);
    const revision = head.revision + 1;
    let changed = false;
    const results = envelope.operations.map((operation) => {
      const { id } = operation;
      const content = JSON.stringify(operation);
      const known = registry.get(id);
      if (known !== undefined) {
        return {
          id,
          status: known === content ? ('duplicate' as const) : ('uuid_reused' as const),
        };
      }
      registry.set(id, content);
      const effective = iso(Math.min(Date.parse(operation.at) + offset, received));
      const written = write(operation, effective, revision);
      changed ||= written.changed;
      return { id, status: written.stale ? ('stale_content' as const) : ('applied' as const) };
    });
    if (changed) head = { ...head, revision };
    const full = envelope.knownRevision === 0 || envelope.knownContentVersion !== contentVersion;
    return {
      kind: 'answered',
      response: {
        epoch: head.epoch,
        revision: head.revision,
        serverTime: iso(received),
        contentVersion,
        results,
        full,
        changes: areas(full ? 0 : envelope.knownRevision),
      },
    };
  }

  function read(known: string | null): ReadOutcome {
    const etag = `W/"u${USER_ID}.e${head.epoch}.r${head.revision}.c${contentVersion}"`;
    if (known === etag) return { kind: 'not-modified' };
    return {
      kind: 'photo',
      etag,
      photo: { userId: USER_ID, ...head, contentVersion, serverTime: iso(now()), areas: areas(0) },
    };
  }

  return {
    sync,
    read,
    areas: () => areas(0),
    reset(): void {
      head = { epoch: head.epoch + 1, revision: head.revision + 1, resetAt: iso(now()) };
      stored = emptyStored();
    },
    publish(version: string): void {
      contentVersion = version;
    },
  };
}

export type SyncServer = ReturnType<typeof createSyncServer>;

// A device's network to that server: it can be cut, each direction takes its time, and the answer to a
// batch the server applied can get lost on the way back.
export function connectTo(server: SyncServer, scheduler: Scheduler) {
  const network = {
    online: true,
    upMs: 0,
    downMs: 0,
    photoMs: 0,
    keepaliveMs: 0,
    losesAnswers: false,
    drops: false,
  };
  const sends: SyncEnvelope[] = [];
  const offline = { kind: 'failed', failure: { kind: 'offline' } } as const;
  const travel = (ms: number): Promise<void> =>
    ms === 0 ? Promise.resolve() : new Promise((resolve) => scheduler.setTimeout(resolve, ms));
  const transport: SyncTransport = {
    async readProgress(etag) {
      await travel(network.photoMs);
      return network.online ? server.read(etag) : offline;
    },
    async sendBatch(envelope) {
      const { upMs, downMs, losesAnswers, drops } = network;
      sends.push(envelope);
      if (!network.online) return offline;
      await travel(upMs);
      if (drops) return offline;
      const outcome = server.sync(envelope);
      await travel(downMs);
      return losesAnswers ? offline : outcome;
    },
    sendOnUnload(envelope) {
      if (network.online) void travel(network.keepaliveMs).then(() => server.sync(envelope));
    },
    importProgress: async () => offline,
  };
  return { transport, network, sends };
}
