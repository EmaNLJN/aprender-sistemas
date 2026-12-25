import { createStore } from 'zustand/vanilla';
import { cloneJson } from '../../../shared/lib/clone-json';
import type { StorageLike } from '../../../shared/lib/versioned-storage';
import type { SendOutcome, SyncEnvelope, SyncFailure, SyncTransport } from '../api/sync-transport';
import {
  COPY_KEY,
  EPOCH_COPY_KEY,
  QUEUE_KEY,
  type EnumerableStorage,
  type SpaceStorage,
} from './account-space';
import {
  applyRows,
  holding,
  keepViewChoices,
  onlyFields,
  pendingClocks,
  type PendingClocks,
} from './apply-rows';
import { onceABurst } from './burst';
import { createClockWatch } from './clock-watch';
import { applyOperations } from './converge';
import { diffArea, newAttempt } from './diff-progress';
import { mergeAreas } from './merge-areas';
import { createImportFlow } from './import-flow';
import { fieldKeyOf, isKnownOperation, type Operation, type OperationBody } from './operations';
import { createOwnOperations, type Reasons } from './own-operations';
import {
  AREA_NAMES,
  type ProgressAreaName,
  type ProgressContext,
  type ProgressSnapshot,
} from './progress-snapshot';
import { dateFollowers, enqueue, nextBatch, settle, type Stamp } from './queue';
import { operationsOfEpoch, stampEpochs, stampTyped } from './queue-epochs';
import { reevaluate, unflaggedAnswers } from './reevaluate';
import {
  emptyAreas,
  type ProgressAreas,
  type ProgressPhoto,
  type SyncResponse,
} from './server-rows';
import {
  BACKUP_SEND_MS,
  MAX_BATCH_BYTES,
  MAX_BATCH_OPERATIONS,
  MAX_KEEPALIVE_BYTES,
  MINUTE_MS,
  NOTICE_BURST_MS,
  PHOTO_WAIT_WITHOUT_COPY_MS,
  PHOTO_WAIT_WITH_COPY_MS,
  REQUEST_TIMEOUT_MS,
  SIGN_OUT_EXTRA_REQUESTS,
  SYNC_FORMAT,
} from './sync-limits';
import {
  blankCopy,
  blankQueue,
  readCopy,
  readEpochCopy,
  readQueue,
  removeRecord,
  writeRecord,
  type CopyRecord,
  type EpochCopyRecord,
  type QueueRecord,
} from './sync-records';
import { createSendSchedule, type Scheduler } from './send-schedule';
import { UNSENT_FILE_FORMAT } from './sync-texts';
import type {
  FlushOutcome,
  ProgressSync,
  ProgressSyncState,
  SignOutChoice,
  StorageMode,
  UnsentFile,
} from './types';
import { uuidV4, type FillRandom } from './uuid-v4';
import type { V1Candidate, V1Keys, V1Parsers } from './v1-import';

export interface AreaStore<S> {
  read(): S;
  apply(state: S): void;
  subscribe(listener: () => void): () => void;
  // A store this document never opened holds nothing the student did here.
  isOpen?(): boolean;
  // Runs right before the store merges what another tab saved, with what this tab holds.
  beforeMerge?(listener: (own: S) => void): void;
}

export type ProgressStores = {
  readonly [A in ProgressAreaName]: AreaStore<ProgressSnapshot[A]>;
};

export type { Scheduler };

export interface V1Source {
  readonly candidate: V1Candidate | null;
  readonly keys: V1Keys;
  readonly parsers: V1Parsers;
  readonly storage: StorageLike;
}

export interface BootOptions {
  readonly userId: number;
  readonly mode: StorageMode;
  readonly space: SpaceStorage;
  readonly context: ProgressContext;
  readonly v1: V1Source;
  createMemory(): EnumerableStorage;
  rememberSharedMode(shared: boolean): void;
}

export interface ProgressSyncDependencies {
  readonly transport: SyncTransport;
  readonly stores: ProgressStores;
  readonly scheduler: Scheduler;
  readonly randomFill: FillRandom;
}

export interface ProgressSyncEngine extends ProgressSync {
  isRunning(): boolean;
  boot(options: BootOptions): Promise<void>;
  start(): void;
  resume(): void;
  onOnline(): void;
  onVisible(): void;
  onHidden(): void;
  onPageHide(): void;
  exclusive<T>(kind: 'import' | 'reset', task: () => Promise<T>, whenBusy: () => T): Promise<T>;
  // Another tab of the account changed the copy or the queue: read them again, without the network.
  onSpaceChanged(): void;
  // Another tab heard from the server something this one may not see: ask, within the usual limits.
  onNews(): void;
  // Another tab chose «computadora compartida»: nothing more is written in the browser.
  onSharedElsewhere(): void;
  // From the server's confirmation of «Borrar todo»: what is cleared next is not a change to send.
  beginOwnReset(): void;
  importFile(text: string): Promise<string>;
  afterOwnReset(): Promise<void>;
}

const INITIAL_STATE: ProgressSyncState = {
  status: null,
  mode: 'browser',
  unsentCount: 0,
  lostOnUnload: 0,
  clockSkewMs: null,
  rejectedCount: 0,
  acknowledgedRejections: 0,
  acceptedCount: 0,
  accountMismatch: null,
  epochChange: null,
  importQuestion: null,
  lastImport: null,
  importNotice: null,
  busy: null,
};

interface Projection {
  // The stores are rebuilt from a blank state: the epoch moved.
  readonly fromBlank?: boolean;
  // Queued changes written over the stores before the rows, which win only where they are newer.
  readonly replayed?: readonly Operation[];
  readonly clocksOver?: (queued: PendingClocks) => PendingClocks;
}

// What the account holds now: a duplicate had arrived already.
function countAccepted(results: SyncResponse['results']): number {
  return results.filter(({ status }) => status === 'applied' || status === 'duplicate').length;
}

const asQueued = (queued: PendingClocks): PendingClocks => queued;

const PROBLEM_REASONS = {
  offline: 'offline',
  error: 'error',
  'signed-out': 'signed-out',
  outdated: 'outdated',
} as const;

function sameJson(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function knowsLess(mine: CopyRecord, other: CopyRecord | null): boolean {
  if (other === null) return false;
  if (mine.epoch !== other.epoch) return mine.epoch < other.epoch;
  return mine.revision < other.revision;
}

function isEmptyAreas(areas: ProgressAreas): boolean {
  return sameJson(areas, emptyAreas());
}

export function createProgressSync(dependencies: ProgressSyncDependencies): ProgressSyncEngine {
  const { transport, stores, scheduler } = dependencies;
  const state = createStore<ProgressSyncState>(() => INITIAL_STATE);
  const inFlight = new Set<string>();
  // The areas whose next notice brings what another tab saved.
  const merging = new Set<ProgressAreaName>();
  let convergence: unknown = null;
  const own = createOwnOperations();
  // The queue was there when last looked at: gone now, another tab cleared the space.
  let queueSeen = false;
  // What was queued before this document booted, what another tab queued since, and when it last did.
  let leftovers: ReadonlySet<string> = new Set();
  const theirs = new Set<string>();
  let theirsLastAt = 0;
  // The copy as last parsed, by its text.
  let parsedCopy: { text: string | null; record: CopyRecord | null } = { text: null, record: null };
  let backup: unknown = null;
  // Fields the server refused: the stores keep what was typed until it is typed again.
  const refusedFields = new Set<string>();
  // The text of the copy and the queue as last looked at.
  let seenSpace = '';
  // A store merged while the rows were being written over it.
  let mergedWhileProjecting = false;
  const schedule = createSendSchedule(scheduler, (asks) => void flush(asks));
  const clock = createClockWatch(
    () => scheduler.now(),
    () => scheduler.monotonic?.() ?? performance.now(),
  );
  let session: BootOptions | null = null;
  let copy: CopyRecord = blankCopy(0);
  let epochCopy: EpochCopyRecord | null = null;
  let baseline: ProgressSnapshot | null = null;
  let suppressed = 0;
  let stopped = false;
  // After «Salir» clears the space the stores still change (a view saving on its way out): none of
  // it is kept. Over a queue that stays, what changes joins it.
  let discarded = false;
  let waitingForSignIn = false;
  let outdated = false;
  // The epoch comes from a stored copy or from a photo: nothing is sent before one of them says it.
  let epochKnown = false;
  let copyStored = false;
  // Between the two ends of the own «Borrar todo».
  let erasing = false;
  // From the end of the boot the views are open.
  let booted = false;
  let epochMovedWithoutPhoto = false;
  // Counts the own «Borrar todo»: an answer to a request made before the last one says nothing.
  let resets = 0;
  let lastContactAt = 0;
  // Whether `copy.clockOffsetMs` is a measure, not the 0 of a new copy.
  let offsetKnown = false;
  let sending: Promise<void> | null = null;

  const patch = (partial: Partial<ProgressSyncState>): void => state.setState(partial);
  const opened = (): BootOptions => {
    if (session === null) throw new Error('La sincronización todavía no arrancó.');
    return session;
  };
  const nowIso = (): string => new Date(scheduler.now()).toISOString();
  const stamp = (): Stamp => ({
    id: uuidV4(dependencies.randomFill),
    // The raw device clock, the one of sentAt: the server corrects both together (FR-002).
    at: nowIso(),
  });

  function textOf(key: string): string | null {
    try {
      return opened().space.getItem(key);
    } catch {
      return null;
    }
  }

  // Parsing it costs as much as the account holds: once for each text.
  function storedCopy(): CopyRecord | null {
    const text = textOf(COPY_KEY);
    if (text !== parsedCopy.text) {
      parsedCopy = { text, record: readCopy(opened().space, opened().userId) };
    }
    return parsedCopy.record;
  }

  function reasonsToBeMissing(stored: CopyRecord | null): Reasons {
    const aside = readEpochCopy(opened().space)?.operations ?? [];
    return {
      epoch: stored?.epoch ?? (epochKnown ? copy.epoch : null),
      setAside: new Set(aside.map((operation) => operation.id)),
      areas: stored !== null && !knowsLess(stored, copy) ? stored.areas : copy.areas,
      clockOffsetMs: copy.clockOffsetMs,
      inFlight,
    };
  }

  // Another tab took the queue away: signing out, «Borrar todo» or the shared computer.
  const queueTakenAway = (): boolean => queueSeen && textOf(QUEUE_KEY) === null;

  // The queue as this document knows it should be: what is stored, plus what it queued and another
  // tab wrote over. The copy is read before the queue: nothing slow goes between it and a write.
  function queueRecord(stored: CopyRecord | null = storedCopy()): QueueRecord {
    const queued = readQueue(opened().space);
    const blank = () => blankQueue(new Date(scheduler.now()));
    // Nothing goes back over a queue that was taken away.
    if (queued === null && queueTakenAway()) return blank();
    queueSeen ||= queued !== null;
    return own.restore(queued ?? blank(), () => reasonsToBeMissing(stored));
  }

  // Writes back at once what another tab wrote over.
  function heal(): void {
    const stored = readQueue(opened().space)?.operations.length ?? 0;
    if (queueRecord().operations.length > stored) updateQueue((record) => record);
  }

  const unsentOperations = (): Operation[] => queueRecord().operations.filter(isKnownOperation);

  function refreshCounts(): void {
    const unsentCount = unsentOperations().length;
    const inMemory = state.getState().mode !== 'browser';
    const epochCount = epochCopy?.operations.length ?? 0;
    patch({
      unsentCount,
      lostOnUnload: inMemory ? unsentCount + epochCount : 0,
    });
  }

  function moveToMemory(mode: StorageMode): void {
    const { space } = opened();
    const queue = queueRecord();
    space.switchBacking(opened().createMemory());
    writeRecord(space, QUEUE_KEY, queue);
    writeRecord(space, COPY_KEY, copy);
    if (epochCopy !== null) writeRecord(space, EPOCH_COPY_KEY, epochCopy);
    patch({ mode });
  }

  // The stored copy may be of an epoch this tab has not heard of: what is typed now belongs there.
  function epochOfNow(stored: CopyRecord | null): number | null {
    if (stored === null) return epochKnown ? copy.epoch : null;
    return epochKnown ? Math.max(stored.epoch, copy.epoch) : stored.epoch;
  }

  // What this document may send or show: nothing made in another epoch than its own.
  function currentOperations(): Operation[] {
    return operationsOfEpoch(queueRecord(), copy.epoch);
  }

  function updateQueue(change: (record: QueueRecord) => QueueRecord): void {
    const stored = storedCopy();
    const epoch = epochOfNow(stored);
    // What was queued before it was taken away is not brought back by writing again.
    if (queueTakenAway()) own.clear();
    const before = queueRecord(stored);
    const changed = { ...change(before), touchedAt: nowIso() };
    const next = stampTyped(before, stampEpochs(before, changed, epoch), scheduler.now());
    const known = new Set(before.operations.map((operation) => operation.id));
    const added = next.operations.filter((operation) => !known.has(operation.id));
    clock.note(added, offsetKnown ? copy.clockOffsetMs : null);
    for (const operation of next.operations) known.delete(operation.id);
    own.forget(known);
    own.remember(added, next);
    if (!writeRecord(opened().space, QUEUE_KEY, next)) {
      moveToMemory('blocked');
      writeRecord(opened().space, QUEUE_KEY, next);
    }
    queueSeen = true;
    refreshCounts();
  }

  // A new account with an empty photo and nothing queued has nothing to remember: a quiet boot
  // writes nothing. The first queued change saves the epoch it was made in.
  function writeCopy(): void {
    if (!epochKnown) return;
    const untouched = copy.epoch === 1 && copy.revision === 0 && isEmptyAreas(copy.areas);
    if (untouched && !copyStored && queueRecord().operations.length === 0) return;
    copyStored = true;
    // Another tab may have stored what this one has not heard of yet.
    if (knowsLess(copy, readCopy(opened().space, copy.userId))) return;
    if (!writeRecord(opened().space, COPY_KEY, copy)) moveToMemory('blocked');
  }

  function forgetEpoch(): void {
    copy = { ...blankCopy(copy.userId), clockOffsetMs: copy.clockOffsetMs };
    epochKnown = false;
    epochMovedWithoutPhoto = false;
    copyStored = false;
    removeRecord(opened().space, COPY_KEY);
  }

  // What a new change must not replace: what this tab, another one or a closed page sent. A mark
  // with more time left than a request may take comes from a clock that was set back since.
  function onItsWay(record: QueueRecord): ReadonlySet<string> {
    const now = scheduler.now();
    const live = Object.entries(record.travelling ?? {}).filter(
      ([, until]) => until > now && until <= now + REQUEST_TIMEOUT_MS,
    );
    return new Set([...inFlight, ...live.map(([id]) => id)]);
  }

  function travelUntil(batch: readonly Operation[], until: number): void {
    updateQueue((record) => {
      const queued = new Set(record.operations.map((operation) => operation.id));
      const others = Object.entries(record.travelling ?? {}).filter(([id]) => queued.has(id));
      const marked = batch.map((operation) => [operation.id, until] as const);
      return { ...record, travelling: Object.fromEntries([...others, ...marked]) };
    });
  }

  // Marks a request as leaving; the returned function ends the marks once this tab knows it is over.
  // A mark another send set on the same operation, before or after, stays until it expires.
  function departure(batch: readonly Operation[]): () => void {
    const until = scheduler.now() + REQUEST_TIMEOUT_MS;
    const taken = onItsWay(queueRecord());
    const own = batch.filter((operation) => !taken.has(operation.id));
    if (batch.length > 0) travelUntil(batch, until);
    return () => {
      const travelling = queueRecord().travelling ?? {};
      const still = own.filter((operation) => travelling[operation.id] === until);
      if (still.length > 0) travelUntil(still, scheduler.now());
    };
  }

  function readAll(): ProgressSnapshot {
    return {
      route: stores.route.read(),
      lab: stores.lab.read(),
      campaign: stores.campaign.read(),
      systems: stores.systems.read(),
    };
  }

  function enqueueBodies(bodies: readonly OperationBody[]): void {
    if (bodies.length === 0) return;
    for (const body of bodies) refusedFields.delete(fieldKeyOf(body));
    updateQueue((record) => ({
      ...record,
      operations: enqueue(record.operations, bodies, onItsWay(record), stamp),
    }));
    if (!copyStored) writeCopy();
    if (state.getState().status === 'synced') patch({ status: 'pending' });
    schedule.afterChange();
  }

  // A request on its way may have left before what there is to hear, and a timer that fires
  // meanwhile is spent: ask once it is over.
  function askSoonForNews(): void {
    if (sending === null) schedule.askSoon();
    else void sending.then(() => schedule.askSoon());
  }

  // Unlike `suppressed`, it also says whether the changes of this tab are being listened to at all.
  function listening(): boolean {
    return session !== null && baseline !== null && !discarded && !erasing;
  }

  // What this tab did to an area since the last look, queued.
  function enqueueChange(area: ProgressAreaName, value: unknown): void {
    const before = baseline as ProgressSnapshot;
    const current = { ...before, [area]: value } as ProgressSnapshot;
    baseline = current;
    if (area === 'lab' && newAttempt(before.lab, current.lab)) askSoonForNews();
    enqueueBodies(diffArea(area, before, current, opened().context));
  }

  // Before the views open, and in a store never opened, nothing was done by the student.
  function inUse(area: ProgressAreaName): boolean {
    return booted && stores[area].isOpen?.() !== false;
  }

  function onStoreChange(area: ProgressAreaName): void {
    if (session === null || baseline === null || discarded) return;
    const merged = merging.delete(area);
    const value = stores[area].read();
    if (suppressed > 0 || erasing || merged || !inUse(area)) {
      baseline = { ...baseline, [area]: value } as ProgressSnapshot;
      if (merged) convergeSoon();
      return;
    }
    enqueueChange(area, value);
  }

  // What a store merges was written, and queued, by another tab: only what this one holds is its own.
  function onBeforeMerge(area: ProgressAreaName, own: unknown): void {
    if (suppressed > 0) {
      mergedWhileProjecting = true;
      return;
    }
    if (!listening()) return;
    enqueueChange(area, cloneJson(own));
    merging.add(area);
  }

  // Not at once: the store that merged is still telling its listeners.
  function convergeSoon(): void {
    if (convergence !== null) return;
    convergence = scheduler.setTimeout(() => {
      convergence = null;
      if (booted && !stopped && !erasing) converge(false);
    }, 0);
  }

  function catchUp(): void {
    for (const area of AREA_NAMES) onStoreChange(area);
  }

  // A store that merged another tab's text into what it was given gets the truth written over it
  // once more: by then it has nothing left to merge.
  function project(areas: ProgressAreas, projection: Projection = {}): void {
    writeStores(areas, projection);
    if (mergedWhileProjecting) writeStores(areas, projection);
  }

  function writeStores(
    areas: ProgressAreas,
    { fromBlank = false, replayed = [], clocksOver = asQueued }: Projection = {},
  ): void {
    const { context } = opened();
    catchUp();
    mergedWhileProjecting = false;
    const current = readAll();
    const next = applyRows(
      applyOperations(fromBlank ? context.blankSnapshot() : current, replayed, context),
      areas,
      clocksOver(pendingClocks(queueRecord().operations, copy.clockOffsetMs)),
      context,
    );
    if (booted) keepViewChoices(next, current);
    suppressed += 1;
    try {
      for (const area of AREA_NAMES) {
        if (!sameJson(next[area], current[area]))
          (stores[area] as AreaStore<unknown>).apply(next[area]);
      }
    } finally {
      suppressed -= 1;
    }
    // What the stores kept, not what they were given: a store drops what the content lacks.
    baseline = readAll();
  }

  // What the stores show is the rows of the copy plus the queue, never the other way around.
  function converge(fromBlank: boolean): void {
    project(copy.areas, {
      fromBlank,
      replayed: currentOperations(),
      clocksOver: (queued) => holding(queued, refusedFields),
    });
  }

  function envelopeOf(operations: readonly Operation[], sentAtMs: number): SyncEnvelope {
    return {
      epoch: copy.epoch,
      sentAt: new Date(sentAtMs).toISOString(),
      knownRevision: copy.revision,
      knownContentVersion: copy.contentVersion,
      format: SYNC_FORMAT,
      operations,
    };
  }

  function stop(): void {
    stopped = true;
    schedule.cancel();
  }

  function adoptPhoto(photo: ProgressPhoto, etag: string | null): void {
    copy = {
      ...copy,
      epoch: photo.epoch,
      revision: photo.revision,
      contentVersion: photo.contentVersion,
      resetAt: photo.resetAt,
      etag,
      areas: photo.areas,
    };
    writeCopy();
  }

  // FR-075: the copy adds to what an earlier reset, or another tab, already left there.
  function keepEpochCopy(operations: readonly Operation[], epoch: number): void {
    if (operations.length === 0) return;
    const kept = readEpochCopy(opened().space)?.operations ?? epochCopy?.operations ?? [];
    const keptIds = new Set(kept.map((operation) => operation.id));
    epochCopy = {
      format: 1,
      epoch,
      createdAt: nowIso(),
      operations: [...kept, ...operations.filter((operation) => !keptIds.has(operation.id))],
    };
    if (!writeRecord(opened().space, EPOCH_COPY_KEY, epochCopy)) moveToMemory('blocked');
  }

  // The copy is written before the queue is emptied: a failed write leaves the stored queue whole.
  // True when something was set aside.
  function setAside(isStale: (operation: Operation) => boolean, epoch: number): boolean {
    const stale = queueRecord().operations.filter(isStale);
    if (stale.length === 0) return false;
    keepEpochCopy(stale, epoch);
    const gone = new Set(stale.map((operation) => operation.id));
    updateQueue((record) => ({
      ...record,
      operations: record.operations.filter((operation) => !gone.has(operation.id)),
    }));
    return true;
  }

  // Made before `epoch`; `unstamped` answers for the ones made when no epoch was known.
  function madeBefore(epoch: number, unstamped: boolean): (operation: Operation) => boolean {
    const { epochs = {} } = queueRecord();
    return ({ id }) => (epochs[id] === undefined ? unstamped : epochs[id] < epoch);
  }

  function epochNotice(resetAt: string | null): void {
    const persisted = state.getState().mode === 'browser';
    const count = epochCopy?.operations.length ?? 0;
    const copyInfo = count > 0 ? { count, persisted } : null;
    // This tab's own «Borrar todo» forgets the epoch instead: the change it sees is never its own.
    patch({ epochChange: { resetAt, ownReset: false, copy: copyInfo } });
    refreshCounts();
  }

  function mismatch(): void {
    stop();
    refreshCounts();
    const { mode, unsentCount } = state.getState();
    const epochCount = epochCopy?.operations.length ?? 0;
    patch({
      accountMismatch: {
        lostOnReload: mode === 'browser' ? 0 : unsentCount + epochCount,
      },
    });
  }

  // Each age is measured on one clock, so the skew of the device does not matter.
  function queueOutlivedReset(photo: ProgressPhoto): boolean {
    if (photo.resetAt === null) return true;
    const sinceReset = Date.parse(photo.serverTime) - Date.parse(photo.resetAt);
    return queueRecord().operations.every(
      (operation) => scheduler.now() - Date.parse(operation.at) <= sinceReset,
    );
  }

  // FR-075: what was made in an older epoch is set aside; what was made when none was known, only
  // when something of it is older than the last reset.
  function adoptEpoch(photo: ProgressPhoto, etag: string | null): boolean {
    const moved = epochKnown && photo.epoch !== copy.epoch;
    const unstamped = epochKnown ? moved : !queueOutlivedReset(photo);
    const aside = setAside(
      madeBefore(photo.epoch, unstamped),
      epochKnown && moved ? copy.epoch : photo.epoch - 1,
    );
    const rebuilt = moved || (!epochKnown && aside);
    epochKnown = true;
    epochMovedWithoutPhoto = false;
    adoptPhoto(photo, etag);
    lastContactAt = scheduler.now();
    if (rebuilt || aside) epochNotice(photo.resetAt);
    regradeFromRows();
    return rebuilt;
  }

  async function loadPhoto(): Promise<void> {
    const generation = resets;
    const read = await transport.readProgress(null, new AbortController().signal);
    if (stopped || generation !== resets) return;
    if (read.kind !== 'photo') {
      await handleFailure(
        read.kind === 'failed' ? read.failure : { kind: 'error', retryAfterSeconds: null },
      );
      return;
    }
    if (read.photo.userId !== opened().userId) {
      mismatch();
      return;
    }
    const moved = adoptEpoch(read.photo, read.etag);
    schedule.answered();
    converge(moved);
    const status = unsentOperations().length === 0 ? 'synced' : 'pending';
    patch({ status });
    if (status === 'pending') schedule.sendSoon();
  }

  async function epochMoved(): Promise<void> {
    setAside(madeBefore(copy.epoch + 1, true), copy.epoch);
    epochMovedWithoutPhoto = true;
    await loadPhoto();
  }

  async function handleFailure(failure: SyncFailure): Promise<void> {
    switch (failure.kind) {
      case 'offline':
        patch({ status: 'offline' });
        schedule.retry(null);
        return;
      case 'signed-out':
        waitingForSignIn = true;
        patch({ status: 'signed-out' });
        return;
      case 'account-mismatch':
        mismatch();
        return;
      case 'epoch-mismatch':
        await epochMoved();
        return;
      case 'outdated':
        outdated = true;
        patch({ status: 'outdated' });
        return;
      case 'disabled':
        // A boot refused with it has nothing to correct: it reports no status at all.
        if (state.getState().status === null) {
          stop();
          return;
        }
        // The account may be enabled again: what waits leaves after the next sign-in.
        waitingForSignIn = true;
        patch({ status: 'signed-out' });
        return;
      default:
        patch({ status: 'error' });
        schedule.retry('retryAfterSeconds' in failure ? failure.retryAfterSeconds : null);
    }
  }

  function regrade(
    stale: readonly OperationBody[],
    waiting: readonly Operation[],
  ): OperationBody[] {
    const { context } = opened();
    const answeredAgain = new Set(waiting.map(fieldKeyOf));
    return stale
      .flatMap((operation) => reevaluate(operation, context) ?? [])
      .filter((body) => !answeredAgain.has(fieldKeyOf(body)));
  }

  // R11: an answer stored without its flag is graded again once this document has the content the
  // server grades with. Only fresh rows: stale ones could answer over another device.
  function regradeFromRows(): void {
    if (copy.contentVersion !== opened().context.contentVersion) return;
    const bodies = regrade(unflaggedAnswers(copy.areas), queueRecord().operations);
    if (bodies.length === 0) return;
    updateQueue((record) => ({
      ...record,
      operations: enqueue(record.operations, bodies, onItsWay(record), stamp),
    }));
  }

  // A request that may have reached the server: what was typed while it travelled must not lose to it.
  function dateQueuedFollowers(): void {
    const record = queueRecord();
    const operations = dateFollowers(record.operations, [], onItsWay(record), stamp);
    if (operations !== record.operations) updateQueue((latest) => ({ ...latest, operations }));
  }

  // A row that lost to a queued change stayed in the copy and no answer brings it again: once that
  // change leaves, its field is shown from there. A refused one stays as the stores have it.
  function projectAnswer(
    changes: ProgressAreas,
    answered: readonly Operation[],
    refused: readonly Operation[],
  ): void {
    for (const operation of refused) refusedFields.add(fieldKeyOf(operation));
    const released = new Set(
      answered.map(fieldKeyOf).filter((fieldKey) => !refusedFields.has(fieldKey)),
    );
    project(changes, { clocksOver: (queued) => holding(queued, refusedFields) });
    project(copy.areas, { clocksOver: (queued) => onlyFields(queued, released) });
  }

  function handleAnswer(
    batch: readonly Operation[],
    response: SyncResponse,
    sentAtMs: number,
    moreWaiting: boolean,
  ): void {
    const { context } = opened();
    lastContactAt = scheduler.now();
    schedule.answered();
    const offset = Date.parse(response.serverTime) - sentAtMs;
    offsetKnown = true;
    copy = {
      ...copy,
      epoch: response.epoch,
      revision: response.revision,
      contentVersion: response.contentVersion,
      clockOffsetMs: offset,
      areas: mergeAreas(copy.areas, response.changes, response.full),
    };
    writeCopy();
    const sameContent = response.contentVersion === context.contentVersion;
    let answered: readonly Operation[] = [];
    let refused: readonly Operation[] = [];
    let regradedCount = 0;
    updateQueue((record) => {
      const settlement = settle(record.operations, batch, response.results);
      ({ answered, refused } = settlement);
      const remaining = dateFollowers(settlement.remaining, batch, onItsWay(record), stamp);
      const regraded = sameContent ? regrade(settlement.stale, remaining) : [];
      regradedCount = regraded.length;
      const queued = enqueue(remaining, regraded, onItsWay(record), stamp);
      return { ...record, operations: clock.correct(queued, offset, stamp) };
    });
    projectAnswer(response.changes, answered, refused);
    const rejectedCount = state.getState().rejectedCount + refused.length;
    const acceptedCount = state.getState().acceptedCount + countAccepted(response.results);
    const status = unsentOperations().length === 0 ? 'synced' : 'pending';
    patch({
      clockSkewMs: sentAtMs - Date.parse(response.serverTime),
      rejectedCount,
      acceptedCount,
      status,
    });
    if (status !== 'pending') return;
    // A backlog leaves at once; what was typed meanwhile waits for its pause, like any change.
    if (moreWaiting || regradedCount > 0) schedule.sendSoon();
    else schedule.afterChange();
  }

  function canSend(): boolean {
    const free = sending === null && state.getState().busy !== 'reset';
    return session !== null && !stopped && !outdated && !waitingForSignIn && free;
  }

  const spaceTakenAway = (): boolean => queueTakenAway() && textOf(COPY_KEY) === null;

  function leftBehind(epoch: number): boolean {
    return spaceTakenAway() || Math.max(copy.epoch, storedCopy()?.epoch ?? 0) > epoch;
  }

  async function send(batch: readonly Operation[], moreWaiting: boolean): Promise<void> {
    const { userId } = opened();
    const generation = resets;
    const sentAtMs = scheduler.now();
    const sentEpoch = copy.epoch;
    const over = departure(batch);
    for (const operation of batch) inFlight.add(operation.id);
    let outcome: SendOutcome;
    try {
      outcome = await transport.sendBatch(envelopeOf(batch, sentAtMs), userId);
    } finally {
      for (const operation of batch) inFlight.delete(operation.id);
    }
    // After «Salir» or another account, an answer must not write the space again.
    if (stopped) return;
    // Another tab may have left this epoch behind while the request travelled, with a «Borrar todo»
    // or by signing out: nothing of the answer is written then.
    if (generation !== resets || leftBehind(sentEpoch)) {
      lookAtSpace();
      if (unsentOperations().length > 0) schedule.sendSoon();
      return;
    }
    over();
    if (outcome.kind === 'answered') {
      handleAnswer(batch, outcome.response, sentAtMs, moreWaiting);
      return;
    }
    dateQueuedFollowers();
    await handleFailure(outcome.failure);
  }

  // Notes what another tab queued, to leave it to that tab for a while.
  function noteTheirs(): void {
    for (const { id } of currentOperations()) {
      if (own.has(id) || leftovers.has(id) || theirs.has(id)) continue;
      theirs.add(id);
      theirsLastAt = scheduler.now();
    }
  }

  function isDue({ id }: Operation): boolean {
    return own.has(id) || !theirs.has(id) || scheduler.now() - theirsLastAt >= BACKUP_SEND_MS;
  }

  // What this tab may send now: what is due, and before it whatever of the same field waits, so the
  // server gets a field in the order it was typed.
  function dueNow(queued: readonly Operation[]): Operation[] {
    const fields = new Set<string>();
    const due = [...queued].reverse().filter((operation) => {
      const key = fieldKeyOf(operation);
      if (isDue(operation)) fields.add(key);
      return fields.has(key);
    });
    return due.reverse();
  }

  // One timer for what is still left to its author.
  function sendAsBackup(held: readonly Operation[]): void {
    if (backup !== null || held.length === 0) return;
    backup = scheduler.setTimeout(
      () => {
        backup = null;
        void flush(false);
      },
      theirsLastAt + BACKUP_SEND_MS - scheduler.now(),
    );
  }

  async function flush(asks: boolean, everything = false): Promise<void> {
    lookAtSpace();
    if (!canSend()) return;
    if (schedule.waitMs() > 0) {
      schedule.postpone(asks);
      return;
    }
    if (epochMovedWithoutPhoto || !epochKnown) {
      schedule.requested();
      sending = epochMovedWithoutPhoto ? epochMoved() : loadPhoto();
      await sending.finally(() => (sending = null));
      return;
    }
    await sendQueued(asks, everything);
  }

  async function sendQueued(asks: boolean, everything: boolean): Promise<void> {
    // Another tab's request may have landed since this queue was last dated.
    dateQueuedFollowers();
    const queued = currentOperations();
    const waiting = everything ? queued : dueNow(queued);
    sendAsBackup(queued.filter((operation) => !waiting.includes(operation)));
    // After a jump of the clock, an empty request first: its answer says whether to move the dates.
    const jumped = clock.jumped(waiting);
    const batch = jumped
      ? []
      : nextBatch(waiting, inFlight, {
          maxOperations: MAX_BATCH_OPERATIONS,
          maxBytes: MAX_BATCH_BYTES,
        });
    if (batch.length === 0 && !asks && !jumped) return;
    schedule.requested();
    sending = send(batch, waiting.length > batch.length);
    await sending.finally(() => (sending = null));
  }

  function leftReason(): FlushOutcome {
    const { status, accountMismatch, unsentCount } = state.getState();
    if (accountMismatch !== null)
      return { kind: 'left', count: unsentCount, reason: 'account-changed' };
    const reason =
      status === null || status === 'synced' || status === 'pending'
        ? 'error'
        : PROBLEM_REASONS[status];
    return { kind: 'left', count: unsentCount, reason };
  }

  // Waits for the request on its way and says whether it gave up: another one would only make
  // «Salir» wait the whole limit again.
  async function gaveUpOnItsWay(): Promise<boolean> {
    if (sending === null) return false;
    await sending;
    const { status } = state.getState();
    return (status === 'offline' || status === 'error') && queueRecord().operations.length > 0;
  }

  // One request of «Salir», and whether it got anywhere: learning the epoch or the time of the
  // server sends nothing and is not giving up.
  async function flushOnce(): Promise<boolean> {
    const before = unsentOperations().map((operation) => operation.id);
    const knewEpoch = epochKnown;
    const askedTheTime = clock.jumped(currentOperations());
    await flush(false, true);
    const learnedEpoch = !knewEpoch && epochKnown;
    return learnedEpoch || askedTheTime || anyLeft(before);
  }

  // By ids, not by how many: what is typed meanwhile joins the queue as the rest leaves it.
  function anyLeft(ids: readonly string[]): boolean {
    const waiting = new Set(unsentOperations().map((operation) => operation.id));
    return ids.some((id) => !waiting.has(id));
  }

  function stillWaiting(ids: ReadonlySet<string>): boolean {
    return unsentOperations().some((operation) => ids.has(operation.id));
  }

  async function flushNow(): Promise<FlushOutcome> {
    if (session === null) return { kind: 'sent' };
    if (await gaveUpOnItsWay()) return leftReason();
    const asked = new Set(unsentOperations().map((operation) => operation.id));
    let requestsAfterThem = 0;
    while (unsentOperations().length > 0) {
      if (!stillWaiting(asked)) requestsAfterThem += 1;
      if (!canSend()) return leftReason();
      // The server answers well: what is left is what went on being typed.
      if (requestsAfterThem > SIGN_OUT_EXTRA_REQUESTS) {
        return { kind: 'left', count: unsentOperations().length, reason: 'still-writing' };
      }
      const progressed = await flushOnce();
      const { status } = state.getState();
      if ((status !== 'synced' && status !== 'pending') || !progressed) return leftReason();
    }
    return { kind: 'sent' };
  }

  function fileOf(operations: readonly Operation[], epoch: number): UnsentFile | null {
    if (operations.length === 0) return null;
    const exportedAt = nowIso();
    const text = JSON.stringify(
      {
        format: UNSENT_FILE_FORMAT,
        version: 1,
        userId: opened().userId,
        epoch,
        exportedAt,
        operations,
      },
      null,
      2,
    );
    return {
      fileName: `${UNSENT_FILE_FORMAT}-${exportedAt.slice(0, 10)}.json`,
      text,
    };
  }

  async function exclusive<T>(
    kind: 'import' | 'reset',
    task: () => Promise<T>,
    whenBusy: () => T,
  ): Promise<T> {
    if (state.getState().busy !== null) return whenBusy();
    patch({ busy: kind });
    try {
      return await task();
    } finally {
      patch({ busy: null });
      // A timer that fired during the reset found the engine busy and was spent.
      if (kind === 'reset' && session !== null && queueRecord().operations.length > 0)
        schedule.sendSoon();
    }
  }

  async function bootPhoto(hadCopy: boolean): Promise<boolean> {
    const controller = new AbortController();
    const wait = hadCopy ? PHOTO_WAIT_WITH_COPY_MS : PHOTO_WAIT_WITHOUT_COPY_MS;
    const handle = scheduler.setTimeout(() => controller.abort(), wait);
    const read = await transport.readProgress(hadCopy ? copy.etag : null, controller.signal);
    scheduler.clearTimeout(handle);
    if (read.kind === 'not-modified') {
      regradeFromRows();
      return false;
    }
    if (read.kind === 'failed') {
      await handleFailure(read.failure);
      return false;
    }
    if (read.photo.userId !== opened().userId) {
      mismatch();
      return false;
    }
    return adoptEpoch(read.photo, read.etag);
  }

  async function boot(options: BootOptions): Promise<void> {
    session = options;
    patch({ mode: options.mode });
    const stored = readCopy(options.space, options.userId);
    copy = stored ?? blankCopy(options.userId);
    offsetKnown = copy.clockOffsetMs !== 0;
    epochKnown = stored !== null;
    copyStored = stored !== null;
    epochCopy = readEpochCopy(options.space);
    if (epochCopy !== null) epochNotice(copy.resetAt);
    const candidate = options.v1.candidate;
    if (candidate !== null)
      patch({
        importQuestion: {
          source: 'storage',
          summary: candidate.summary,
          stage: 'offer',
        },
      });
    baseline = readAll();
    leftovers = new Set(queueRecord().operations.map((operation) => operation.id));
    dateQueuedFollowers();
    const moved = await bootPhoto(stored !== null);
    converge(moved);
    booted = true;
    refreshCounts();
    // A boot that stopped (403, another account) has no good answer to report: the status stays.
    if (state.getState().status === null && !stopped)
      patch({
        status: unsentOperations().length === 0 ? 'synced' : 'pending',
      });
  }

  function start(): void {
    for (const area of AREA_NAMES) {
      stores[area].subscribe(() => onStoreChange(area));
      stores[area].beforeMerge?.((own) => onBeforeMerge(area, own));
    }
    if (queueRecord().operations.length > 0) schedule.sendSoon();
  }

  // A batch on its way left before the import: its answer may not bring what the import wrote.
  async function askForNews(): Promise<void> {
    if (sending !== null) await sending;
    await flush(true);
  }

  const imports = createImportFlow({
    transport,
    state,
    randomFill: dependencies.randomFill,
    opened,
    epoch: () => (epochKnown ? copy.epoch : null),
    nowIso,
    exclusive,
    askForNews,
    afterFailure: handleFailure,
  });

  function spaceText(): string {
    const { space } = opened();
    try {
      return `${space.getItem(COPY_KEY)}\n${space.getItem(QUEUE_KEY)}`;
    } catch {
      return seenSpace;
    }
  }

  // Adopts the copy another tab wrote when it knows as much or more. True when the epoch moved.
  function adoptStoredCopy(): boolean {
    const stored = readCopy(opened().space, opened().userId);
    if (stored === null) return false;
    const moved = epochKnown && stored.epoch > copy.epoch;
    if (epochKnown && knowsLess(stored, copy)) return false;
    copy = stored;
    epochKnown = true;
    copyStored = true;
    // The copy of the epoch that moved answers what the failed photo would have.
    if (moved) epochMovedWithoutPhoto = false;
    return moved;
  }

  // The other tabs share the queue: what this one said about it may no longer be so.
  function followQueue(): void {
    refreshCounts();
    const { status, unsentCount } = state.getState();
    if (status === 'pending' && unsentCount === 0) patch({ status: 'synced' });
    if (status === 'synced' && unsentCount > 0) {
      patch({ status: 'pending' });
      schedule.afterChange();
    }
  }

  function followsSpace(): boolean {
    return booted && !stopped && !erasing && state.getState().busy !== 'reset';
  }

  function lookAtSpace(): void {
    if (!followsSpace()) return;
    const text = spaceText();
    if (text === seenSpace) return;
    seenSpace = text;
    // Another tab took the space away: what is on screen stays until it is known why.
    if (spaceTakenAway()) return;
    const previous = copy.epoch;
    const moved = adoptStoredCopy();
    noteTheirs();
    heal();
    const aside = setAside(madeBefore(copy.epoch, false), previous);
    if (moved || aside) {
      // An erasure in another tab is told too, with or without something set aside.
      epochCopy = readEpochCopy(opened().space) ?? epochCopy;
      epochNotice(copy.resetAt);
    }
    converge(moved);
    followQueue();
  }

  const onSpaceChanged = onceABurst(scheduler, NOTICE_BURST_MS, lookAtSpace);

  // What the browser holds goes away with the choice: the queue, the copy and the older epoch stay
  // in the memory of this document.
  function moveOutOfBrowser(): void {
    const { space } = opened();
    const queue = queueRecord();
    epochCopy = readEpochCopy(space) ?? epochCopy;
    space.clear();
    space.switchBacking(opened().createMemory());
    writeRecord(space, QUEUE_KEY, queue);
    writeRecord(space, COPY_KEY, copy);
    if (epochCopy !== null) writeRecord(space, EPOCH_COPY_KEY, epochCopy);
    patch({ mode: 'shared' });
    refreshCounts();
  }

  return {
    state,
    onSpaceChanged,
    onNews() {
      if (booted) askSoonForNews();
    },
    onSharedElsewhere() {
      if (session === null || state.getState().mode === 'shared') return;
      // The other tab cleared the browser: what this one queued goes on here, not away with it.
      queueSeen = false;
      moveOutOfBrowser();
    },
    isRunning: () => session !== null,
    boot,
    start,
    flushNow,
    resume() {
      if (!waitingForSignIn) return;
      waitingForSignIn = false;
      schedule.askSoon();
    },
    onOnline() {
      schedule.restartBackoff();
      if (state.getState().status === 'offline') schedule.askSoon();
    },
    onVisible() {
      lookAtSpace();
      if (scheduler.now() - lastContactAt > MINUTE_MS) void flush(true);
    },
    onHidden() {
      if (session !== null && queueRecord().operations.length > 0) schedule.sendSoon();
    },
    onPageHide() {
      if (session === null || stopped || outdated || waitingForSignIn) return;
      if (!epochKnown || epochMovedWithoutPhoto) return;
      dateQueuedFollowers();
      if (clock.jumped(currentOperations())) return;
      const batch = nextBatch(dueNow(currentOperations()), new Set(), {
        maxOperations: MAX_BATCH_OPERATIONS,
        maxBytes: MAX_KEEPALIVE_BYTES,
      });
      if (batch.length === 0) return;
      departure(batch);
      transport.sendOnUnload(envelopeOf(batch, scheduler.now()), session.userId);
    },
    afterSignOut(choice: SignOutChoice) {
      if (session === null) return;
      stop();
      const { space } = opened();
      // «keep» keeps what has not reached the server: with an empty queue there is nothing of that.
      if (choice === 'keep' && queueRecord().operations.length > 0) {
        updateQueue((record) => record);
        return;
      }
      discarded = true;
      own.clear();
      epochCopy = readEpochCopy(space) ?? epochCopy;
      space.clear();
      if (epochCopy !== null && state.getState().mode === 'browser')
        writeRecord(space, EPOCH_COPY_KEY, epochCopy);
      else epochCopy = null;
      // The stores write their own keys into the space: from here on, not in the browser.
      space.switchBacking(opened().createMemory());
      patch({ unsentCount: 0, lostOnUnload: 0 });
    },
    // A file has one epoch: the one of the queue or, with an empty queue, the one of the copy.
    downloadUnsent() {
      if (session === null) return null;
      const queued = queueRecord().operations;
      const epoch = queued.length > 0 ? copy.epoch : (epochCopy?.epoch ?? copy.epoch);
      return fileOf([...queued, ...(epochCopy?.operations ?? [])], epoch);
    },
    downloadEpochCopy: () =>
      epochCopy === null ? null : fileOf(epochCopy.operations, epochCopy.epoch),
    discardEpochCopy() {
      if (session === null) return;
      epochCopy = null;
      removeRecord(opened().space, EPOCH_COPY_KEY);
      const { epochChange } = state.getState();
      if (epochChange !== null) patch({ epochChange: { ...epochChange, copy: null } });
      refreshCounts();
    },
    dismissEpochChange() {
      if (session === null) return;
      epochCopy = null;
      removeRecord(opened().space, EPOCH_COPY_KEY);
      patch({ epochChange: null });
      refreshCounts();
    },
    acknowledgeRejected() {
      patch({ acknowledgedRejections: state.getState().rejectedCount });
    },
    answerImport: imports.answerImport,
    async enterSharedMode() {
      const options = opened();
      if (state.getState().mode === 'shared') return;
      options.rememberSharedMode(true);
      moveOutOfBrowser();
    },
    leaveSharedMode() {
      opened().rememberSharedMode(false);
    },
    exerciseSummary(exerciseId: string) {
      const row = copy.areas.exercises.find((candidate) => candidate.exerciseId === exerciseId);
      if (row === undefined) return null;
      const { attemptCount, legacyAttempts, serverSolvedAt } = row;
      return {
        lastAttemptId: row.lastAttempt?.attemptId ?? null,
        attemptCount,
        legacyAttempts,
        serverSolvedAt,
        proofState: row.proof?.state ?? null,
      };
    },
    exclusive,
    beginOwnReset() {
      erasing = true;
      own.clear();
      // Answers to requests made until now say nothing about what is left.
      resets += 1;
    },
    importFile: imports.importFile,
    async afterOwnReset() {
      if (!erasing) return;
      // A store may have been cleared without a notice.
      catchUp();
      erasing = false;
      schedule.cancel();
      epochCopy = null;
      opened().space.clear();
      forgetEpoch();
      patch({ epochChange: null });
      await loadPhoto();
      refreshCounts();
    },
  };
}
