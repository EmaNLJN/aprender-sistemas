import { createStore } from 'zustand/vanilla';
import { isPlainObject } from '../../../shared/lib/is-plain-object';
import type { StorageLike } from '../../../shared/lib/versioned-storage';
import type { SendOutcome, SyncEnvelope, SyncFailure, SyncTransport } from '../api/sync-transport';
import {
  COPY_KEY,
  EPOCH_COPY_KEY,
  QUEUE_KEY,
  type EnumerableStorage,
  type SpaceStorage,
} from './account-space';
import { applyRows, pendingClocks } from './apply-rows';
import { diffArea } from './diff-progress';
import { mergeAreas } from './merge-areas';
import { fieldKeyOf, type Operation, type OperationBody } from './operations';
import {
  AREA_NAMES,
  type ProgressAreaName,
  type ProgressContext,
  type ProgressSnapshot,
} from './progress-snapshot';
import { enqueue, nextBatch, settle, type Stamp } from './queue';
import { reevaluate } from './reevaluate';
import {
  emptyAreas,
  type ProgressAreas,
  type ProgressPhoto,
  type SyncResponse,
} from './server-rows';
import {
  CHANGE_DELAY_MS,
  CHANGE_MAX_DELAY_MS,
  MAX_BATCH_BYTES,
  MAX_BATCH_OPERATIONS,
  MAX_KEEPALIVE_BYTES,
  MINUTE_MS,
  PHOTO_WAIT_WITHOUT_COPY_MS,
  PHOTO_WAIT_WITH_COPY_MS,
  REQUESTS_PER_MINUTE,
  RETRY_DELAYS_MS,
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
import {
  BUSY,
  IMPORTED,
  IMPORT_ACCOUNT_CHANGED,
  IMPORT_EPOCH_MOVED,
  IMPORT_OUTDATED,
  IMPORT_REFUSED_PREFIX,
  IMPORT_SIGNED_OUT,
  IMPORT_TOO_LARGE,
  IMPORT_UNREACHABLE,
  IMPORT_UNREADABLE,
  NOT_IMPORTED,
  UNSENT_FILE_FORMAT,
} from './sync-texts';
import type {
  FlushOutcome,
  ImportQuestion,
  ImportSource,
  ProgressSync,
  ProgressSyncState,
  SignOutChoice,
  StorageMode,
  UnsentFile,
  V1Summary,
} from './types';
import { uuidV4, type FillRandom } from './uuid-v4';
import {
  archiveV1,
  exportImportBody,
  storageImportBody,
  summarizeLab,
  type ImportBody,
  type ImportTicket,
  type V1Candidate,
  type V1Keys,
  type V1Parsers,
} from './v1-import';

export interface AreaStore<S> {
  read(): S;
  apply(state: S): void;
  subscribe(listener: () => void): () => void;
}

export type ProgressStores = {
  readonly [A in ProgressAreaName]: AreaStore<ProgressSnapshot[A]>;
};

export interface Scheduler {
  now(): number;
  setTimeout(run: () => void, delayMs: number): unknown;
  clearTimeout(handle: unknown): void;
}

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
  withoutEnqueuing<T>(task: () => Promise<T>): Promise<T>;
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
  accountMismatch: null,
  epochChange: null,
  importQuestion: null,
  lastImport: null,
  importNotice: null,
  busy: null,
};

const PROBLEM_REASONS = {
  offline: 'offline',
  error: 'error',
  'signed-out': 'signed-out',
  outdated: 'outdated',
} as const;

function sameJson(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function isEmptyAreas(areas: ProgressAreas): boolean {
  return sameJson(areas, emptyAreas());
}

export function createProgressSync(dependencies: ProgressSyncDependencies): ProgressSyncEngine {
  const { transport, stores, scheduler } = dependencies;
  const state = createStore<ProgressSyncState>(() => INITIAL_STATE);
  const inFlight = new Set<string>();
  const sentAt: number[] = [];
  let session: BootOptions | null = null;
  let copy: CopyRecord = blankCopy(0);
  let epochCopy: EpochCopyRecord | null = null;
  let baseline: ProgressSnapshot | null = null;
  let suppressed = 0;
  let stopped = false;
  let waitingForSignIn = false;
  let outdated = false;
  // The epoch comes from a stored copy or from a photo: nothing is sent before one of them says it.
  let epochKnown = false;
  let copyStored = false;
  let epochMovedWithoutPhoto = false;
  // Counts the own «Borrar todo»: an answer to a request made before the last one says nothing.
  let resets = 0;
  let timer: unknown = null;
  let timerAt = Infinity;
  let firstChangeAt: number | null = null;
  let retryIndex = 0;
  let lastContactAt = 0;
  let sending: Promise<void> | null = null;
  let answerQuestion: ((yes: boolean) => void) | null = null;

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

  function queueRecord(): QueueRecord {
    return readQueue(opened().space) ?? blankQueue(new Date(scheduler.now()));
  }

  function refreshCounts(): void {
    const unsentCount = queueRecord().operations.length;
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

  function updateQueue(change: (record: QueueRecord) => QueueRecord): void {
    const next = { ...change(queueRecord()), touchedAt: nowIso() };
    if (!writeRecord(opened().space, QUEUE_KEY, next)) {
      moveToMemory('blocked');
      writeRecord(opened().space, QUEUE_KEY, next);
    }
    refreshCounts();
  }

  // A new account with an empty photo and nothing queued has nothing to remember: a quiet boot
  // writes nothing. The first queued change saves the epoch it was made in.
  function writeCopy(): void {
    if (!epochKnown) return;
    const untouched = copy.epoch === 1 && copy.revision === 0 && isEmptyAreas(copy.areas);
    if (untouched && !copyStored && queueRecord().operations.length === 0) return;
    copyStored = true;
    if (!writeRecord(opened().space, COPY_KEY, copy)) moveToMemory('blocked');
  }

  function forgetEpoch(): void {
    copy = { ...blankCopy(copy.userId), clockOffsetMs: copy.clockOffsetMs };
    epochKnown = false;
    copyStored = false;
    removeRecord(opened().space, COPY_KEY);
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
    const changed = new Set(bodies.map(fieldKeyOf));
    updateQueue((record) => ({
      ...record,
      operations: enqueue(record.operations, bodies, inFlight, stamp),
      deferred: record.deferred.filter((operation) => !changed.has(fieldKeyOf(operation))),
    }));
    if (!copyStored) writeCopy();
    if (state.getState().status === 'synced') patch({ status: 'pending' });
    scheduleAfterChange();
  }

  function onStoreChange(area: ProgressAreaName): void {
    if (session === null || baseline === null) return;
    const current = {
      ...baseline,
      [area]: stores[area].read(),
    } as ProgressSnapshot;
    const before = baseline;
    baseline = current;
    if (suppressed > 0) return;
    enqueueBodies(diffArea(area, before, current, session.context));
  }

  function catchUp(): void {
    for (const area of AREA_NAMES) onStoreChange(area);
  }

  function project(areas: ProgressAreas, fromBlank: boolean): void {
    const { context } = opened();
    catchUp();
    const current = readAll();
    const next = applyRows(
      fromBlank ? context.blankSnapshot() : current,
      areas,
      pendingClocks(queueRecord().operations, copy.clockOffsetMs),
      context,
    );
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

  function clearTimer(): void {
    if (timer !== null) scheduler.clearTimeout(timer);
    timer = null;
    timerAt = Infinity;
  }

  function schedule(delayMs: number): void {
    const at = scheduler.now() + delayMs;
    if (timer !== null && timerAt <= at) return;
    clearTimer();
    timerAt = at;
    timer = scheduler.setTimeout(() => {
      timer = null;
      timerAt = Infinity;
      void flush(false);
    }, delayMs);
  }

  function scheduleAfterChange(): void {
    const now = scheduler.now();
    firstChangeAt ??= now;
    schedule(Math.max(0, Math.min(CHANGE_DELAY_MS, firstChangeAt + CHANGE_MAX_DELAY_MS - now)));
  }

  function scheduleRetry(retryAfterSeconds: number | null): void {
    const delay =
      retryAfterSeconds !== null
        ? retryAfterSeconds * 1000
        : RETRY_DELAYS_MS[Math.min(retryIndex, RETRY_DELAYS_MS.length - 1)];
    retryIndex += 1;
    schedule(delay);
  }

  function rateDelay(): number {
    const now = scheduler.now();
    while (sentAt.length > 0 && sentAt[0] <= now - MINUTE_MS) sentAt.shift();
    return sentAt.length < REQUESTS_PER_MINUTE ? 0 : sentAt[0] + MINUTE_MS - now;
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
    clearTimer();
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
  function setQueueAside(epoch = copy.epoch): void {
    keepEpochCopy(queueRecord().operations, epoch);
    updateQueue((record) => ({ ...record, operations: [], deferred: [] }));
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

  // FR-075: a queue of an older epoch is set aside; one of an unknown epoch, only when it holds
  // something older than the last reset.
  function adoptEpoch(photo: ProgressPhoto, etag: string | null): boolean {
    const moved = epochKnown ? photo.epoch !== copy.epoch : !queueOutlivedReset(photo);
    if (moved) setQueueAside(epochKnown ? copy.epoch : photo.epoch - 1);
    epochKnown = true;
    epochMovedWithoutPhoto = false;
    adoptPhoto(photo, etag);
    lastContactAt = scheduler.now();
    if (moved) epochNotice(photo.resetAt);
    return moved;
  }

  async function loadPhoto(): Promise<void> {
    const generation = resets;
    const read = await transport.readProgress(null, new AbortController().signal);
    if (generation !== resets) return;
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
    retryIndex = 0;
    project(copy.areas, moved);
    const status = queueRecord().operations.length === 0 ? 'synced' : 'pending';
    patch({ status });
    if (status === 'pending') schedule(0);
  }

  async function epochMoved(): Promise<void> {
    setQueueAside();
    epochMovedWithoutPhoto = true;
    await loadPhoto();
  }

  async function handleFailure(failure: SyncFailure): Promise<void> {
    switch (failure.kind) {
      case 'offline':
        patch({ status: 'offline' });
        scheduleRetry(null);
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
        stop();
        return;
      default:
        patch({ status: 'error' });
        scheduleRetry('retryAfterSeconds' in failure ? failure.retryAfterSeconds : null);
    }
  }

  function regrade(stale: readonly Operation[], waiting: readonly Operation[]): OperationBody[] {
    const { context } = opened();
    const answeredAgain = new Set(waiting.map(fieldKeyOf));
    return stale
      .flatMap((operation) => reevaluate(operation, context) ?? [])
      .filter((body) => !answeredAgain.has(fieldKeyOf(body)));
  }

  // R11: a deferred answer waits until this document has the content the server grades with.
  function regradeDeferred(): void {
    const { deferred } = queueRecord();
    if (deferred.length === 0 || copy.contentVersion !== opened().context.contentVersion) return;
    updateQueue((record) => ({
      ...record,
      operations: enqueue(record.operations, regrade(deferred, record.operations), inFlight, stamp),
      deferred: [],
    }));
  }

  // A change made while its field was travelling is older, on the server clock, than what arrived
  // late: it gets a new id and time, or it would lose to the batch it follows.
  function restamped(waiting: readonly Operation[], batch: readonly Operation[]): Operation[] {
    const sentIds = new Set(batch.map((operation) => operation.id));
    const sentFields = new Set(batch.map(fieldKeyOf));
    return waiting.map((operation) =>
      !sentIds.has(operation.id) && sentFields.has(fieldKeyOf(operation))
        ? { ...operation, ...stamp() }
        : operation,
    );
  }

  function handleAnswer(
    batch: readonly Operation[],
    response: SyncResponse,
    sentAtMs: number,
  ): void {
    const { context } = opened();
    lastContactAt = scheduler.now();
    retryIndex = 0;
    const offset = Date.parse(response.serverTime) - sentAtMs;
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
    let rejected = 0;
    updateQueue((record) => {
      const settlement = settle(record.operations, batch, response.results);
      rejected = settlement.rejected;
      const remaining = restamped(settlement.remaining, batch);
      const regraded = sameContent ? regrade(settlement.stale, remaining) : [];
      const deferred = sameContent ? record.deferred : [...record.deferred, ...settlement.stale];
      return {
        ...record,
        operations: enqueue(remaining, regraded, inFlight, stamp),
        deferred,
      };
    });
    project(response.changes, false);
    const rejectedCount = state.getState().rejectedCount + rejected;
    const status = queueRecord().operations.length === 0 ? 'synced' : 'pending';
    patch({
      clockSkewMs: sentAtMs - Date.parse(response.serverTime),
      rejectedCount,
      status,
    });
    if (status === 'pending') schedule(0);
    else firstChangeAt = null;
  }

  function canSend(): boolean {
    const free = sending === null && state.getState().busy !== 'reset';
    return session !== null && !stopped && !outdated && !waitingForSignIn && free;
  }

  async function send(batch: readonly Operation[]): Promise<void> {
    const { userId } = opened();
    const generation = resets;
    const sentAtMs = scheduler.now();
    sentAt.push(sentAtMs);
    for (const operation of batch) inFlight.add(operation.id);
    let outcome: SendOutcome;
    try {
      outcome = await transport.sendBatch(envelopeOf(batch, sentAtMs), userId);
    } finally {
      for (const operation of batch) inFlight.delete(operation.id);
    }
    if (generation !== resets) {
      if (queueRecord().operations.length > 0) schedule(0);
      return;
    }
    if (outcome.kind === 'answered') handleAnswer(batch, outcome.response, sentAtMs);
    else await handleFailure(outcome.failure);
  }

  async function flush(poll: boolean): Promise<void> {
    if (!canSend()) return;
    if (epochMovedWithoutPhoto || !epochKnown) {
      sending = epochMovedWithoutPhoto ? epochMoved() : loadPhoto();
      await sending.finally(() => (sending = null));
      return;
    }
    const wait = rateDelay();
    if (wait > 0) {
      schedule(wait);
      return;
    }
    const batch = nextBatch(queueRecord().operations, inFlight, {
      maxOperations: MAX_BATCH_OPERATIONS,
      maxBytes: MAX_BATCH_BYTES,
    });
    if (batch.length === 0 && !poll) return;
    sending = send(batch);
    await sending.finally(() => (sending = null));
  }

  function leftReason(): FlushOutcome {
    const { status, accountMismatch, unsentCount } = state.getState();
    if (accountMismatch !== null || stopped)
      return { kind: 'left', count: unsentCount, reason: 'account-changed' };
    const reason =
      status === null || status === 'synced' || status === 'pending'
        ? 'error'
        : PROBLEM_REASONS[status];
    return { kind: 'left', count: unsentCount, reason };
  }

  async function flushNow(): Promise<FlushOutcome> {
    if (session === null) return { kind: 'sent' };
    clearTimer();
    if (sending !== null) await sending;
    while (queueRecord().operations.length > 0) {
      if (!canSend()) return leftReason();
      const before = queueRecord().operations.length;
      const knewEpoch = epochKnown;
      await flush(false);
      const { status } = state.getState();
      if (status !== 'synced' && status !== 'pending') return leftReason();
      const learnedEpoch = !knewEpoch && epochKnown;
      if (!learnedEpoch && queueRecord().operations.length >= before) return leftReason();
    }
    return { kind: 'sent' };
  }

  function fileOf(operations: readonly Operation[]): UnsentFile | null {
    if (operations.length === 0) return null;
    const exportedAt = nowIso();
    const text = JSON.stringify(
      {
        format: UNSENT_FILE_FORMAT,
        version: 1,
        userId: opened().userId,
        epoch: copy.epoch,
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

  function askAgain(question: ImportQuestion): Promise<boolean> {
    patch({ importQuestion: question });
    return new Promise((resolve) => {
      answerQuestion = resolve;
    });
  }

  function failureNotice(failure: SyncFailure): string {
    switch (failure.kind) {
      case 'signed-out':
        return IMPORT_SIGNED_OUT;
      case 'epoch-mismatch':
        return IMPORT_EPOCH_MOVED;
      case 'account-mismatch':
        return IMPORT_ACCOUNT_CHANGED;
      case 'too-large':
        return IMPORT_TOO_LARGE;
      case 'outdated':
        return IMPORT_OUTDATED;
      case 'refused':
        return IMPORT_REFUSED_PREFIX + failure.message;
      default:
        return IMPORT_UNREACHABLE;
    }
  }

  async function runImport(
    build: (ticket: ImportTicket) => ImportBody,
    source: ImportSource,
    summary: V1Summary,
    afterImported: (ticket: ImportTicket) => void,
  ): Promise<string> {
    const { userId } = opened();
    if (!epochKnown) return IMPORT_UNREACHABLE;
    const ticket = {
      importId: uuidV4(dependencies.randomFill),
      epoch: copy.epoch,
      confirm: false,
    };
    let body: ImportBody;
    try {
      body = build(ticket);
    } catch {
      return IMPORT_UNREADABLE;
    }
    let outcome = await transport.importProgress(body, userId);
    if (outcome.kind === 'failed' && outcome.failure.kind === 'needs-confirmation') {
      const yes = await askAgain({ source, summary, stage: 'confirm' });
      if (!yes) return NOT_IMPORTED;
      outcome = await transport.importProgress(build({ ...ticket, confirm: true }), userId);
    }
    if (outcome.kind === 'imported') {
      patch({ lastImport: outcome.report });
      afterImported(ticket);
      await flush(true);
      return IMPORTED;
    }
    const failure = outcome.failure;
    if (
      failure.kind === 'epoch-mismatch' ||
      failure.kind === 'signed-out' ||
      failure.kind === 'account-mismatch'
    ) {
      await handleFailure(failure);
    }
    return failureNotice(failure);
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
      if (kind === 'reset' && session !== null && queueRecord().operations.length > 0) schedule(0);
    }
  }

  async function importV1(): Promise<void> {
    const { v1, userId } = opened();
    const candidate = v1.candidate;
    if (candidate === null) return;
    const notice = await exclusive(
      'import',
      () =>
        runImport(
          (ticket) => storageImportBody(candidate, v1.keys, v1.parsers, ticket),
          'storage',
          candidate.summary,
          (ticket) => {
            const entry = { importId: ticket.importId, importedAt: nowIso() };
            archiveV1(v1.storage, v1.keys, userId, entry, candidate);
          },
        ),
      () => BUSY,
    );
    patch({ importQuestion: null, importNotice: notice });
  }

  async function bootPhoto(hadCopy: boolean): Promise<boolean> {
    const controller = new AbortController();
    const wait = hadCopy ? PHOTO_WAIT_WITH_COPY_MS : PHOTO_WAIT_WITHOUT_COPY_MS;
    const handle = scheduler.setTimeout(() => controller.abort(), wait);
    const read = await transport.readProgress(hadCopy ? copy.etag : null, controller.signal);
    scheduler.clearTimeout(handle);
    if (read.kind === 'not-modified') return false;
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
    const moved = await bootPhoto(stored !== null);
    regradeDeferred();
    project(copy.areas, moved);
    refreshCounts();
    if (state.getState().status === null)
      patch({
        status: queueRecord().operations.length === 0 ? 'synced' : 'pending',
      });
  }

  function start(): void {
    for (const area of AREA_NAMES) stores[area].subscribe(() => onStoreChange(area));
    if (queueRecord().operations.length > 0) schedule(0);
  }

  return {
    state,
    isRunning: () => session !== null,
    boot,
    start,
    flushNow,
    resume() {
      if (!waitingForSignIn) return;
      waitingForSignIn = false;
      schedule(0);
    },
    onOnline() {
      retryIndex = 0;
      if (state.getState().status === 'offline') schedule(0);
    },
    onVisible() {
      if (scheduler.now() - lastContactAt > MINUTE_MS) void flush(true);
    },
    onHidden() {
      if (queueRecord().operations.length > 0) schedule(0);
    },
    onPageHide() {
      if (session === null || stopped || outdated || waitingForSignIn) return;
      if (!epochKnown || epochMovedWithoutPhoto) return;
      const batch = nextBatch(queueRecord().operations, new Set(), {
        maxOperations: MAX_BATCH_OPERATIONS,
        maxBytes: MAX_KEEPALIVE_BYTES,
      });
      if (batch.length > 0)
        transport.sendOnUnload(envelopeOf(batch, scheduler.now()), session.userId);
    },
    afterSignOut(choice: SignOutChoice) {
      if (session === null) return;
      stop();
      const { space } = opened();
      if (choice === 'keep') {
        updateQueue((record) => record);
        return;
      }
      epochCopy = readEpochCopy(space) ?? epochCopy;
      space.clear();
      if (epochCopy !== null && state.getState().mode === 'browser')
        writeRecord(space, EPOCH_COPY_KEY, epochCopy);
    },
    downloadUnsent: () => fileOf([...queueRecord().operations, ...(epochCopy?.operations ?? [])]),
    downloadEpochCopy: () => fileOf(epochCopy?.operations ?? []),
    discardEpochCopy() {
      epochCopy = null;
      removeRecord(opened().space, EPOCH_COPY_KEY);
      patch({ epochChange: null });
      refreshCounts();
    },
    dismissEpochChange() {
      epochCopy = null;
      removeRecord(opened().space, EPOCH_COPY_KEY);
      patch({ epochChange: null });
      refreshCounts();
    },
    acknowledgeRejected() {
      patch({ rejectedCount: 0 });
    },
    async answerImport(yes: boolean) {
      const question = state.getState().importQuestion;
      if (question === null) return;
      if (question.stage === 'confirm') {
        const answer = answerQuestion;
        answerQuestion = null;
        patch({ importQuestion: null });
        answer?.(yes);
        return;
      }
      if (!yes) {
        patch({ importQuestion: null });
        return;
      }
      await importV1();
    },
    async enterSharedMode() {
      const options = opened();
      if (state.getState().mode !== 'browser') return;
      options.rememberSharedMode(true);
      const queue = queueRecord();
      epochCopy = readEpochCopy(options.space) ?? epochCopy;
      options.space.clear();
      options.space.switchBacking(options.createMemory());
      writeRecord(options.space, QUEUE_KEY, queue);
      writeRecord(options.space, COPY_KEY, copy);
      if (epochCopy !== null) writeRecord(options.space, EPOCH_COPY_KEY, epochCopy);
      patch({ mode: 'shared' });
      refreshCounts();
    },
    leaveSharedMode() {
      opened().rememberSharedMode(false);
    },
    exerciseSummary(exerciseId: string) {
      const row = copy.areas.exercises.find((candidate) => candidate.exerciseId === exerciseId);
      if (row === undefined) return null;
      const { attemptCount, legacyAttempts, serverSolvedAt } = row;
      return {
        attemptCount,
        legacyAttempts,
        serverSolvedAt,
        proofState: row.proof?.state ?? null,
      };
    },
    exclusive,
    async withoutEnqueuing<T>(task: () => Promise<T>): Promise<T> {
      catchUp();
      suppressed += 1;
      try {
        return await task();
      } finally {
        suppressed -= 1;
      }
    },
    importFile(text: string) {
      const { v1 } = opened();
      const file: unknown = JSON.parse(text);
      const lab = isPlainObject(file) ? file.lab : undefined;
      return exclusive(
        'import',
        async () => {
          const notice = await runImport(
            (ticket) => exportImportBody(text, v1.parsers, ticket),
            'export',
            summarizeLab(lab),
            () => undefined,
          );
          patch({ importNotice: notice });
          return notice;
        },
        () => BUSY,
      );
    },
    async afterOwnReset() {
      clearTimer();
      resets += 1;
      updateQueue((record) => ({ ...record, operations: [], deferred: [] }));
      epochCopy = null;
      removeRecord(opened().space, EPOCH_COPY_KEY);
      forgetEpoch();
      patch({ epochChange: null });
      await loadPhoto();
      refreshCounts();
    },
  };
}
