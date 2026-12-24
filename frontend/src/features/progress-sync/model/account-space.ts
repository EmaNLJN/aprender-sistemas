import type { StorageLike } from '../../../shared/lib/versioned-storage';
import { fieldKeyOf, type Operation } from './operations';
import { SPACE_LIFETIME_MS } from './sync-limits';

export const SPACE_PREFIX = 'taller-v2:';
export const SHARED_MODE_PREFIX = 'taller-v2-compartida:';
export const ARCHIVE_PREFIX = 'taller-v1-importado:';
export const COPY_KEY = 'copia';
export const QUEUE_KEY = 'cola';
export const EPOCH_COPY_KEY = 'copia-epoca';

export interface EnumerableStorage extends StorageLike {
  readonly length: number;
  key(index: number): string | null;
}

export interface SpaceStorage extends StorageLike {
  switchBacking(backing: EnumerableStorage): void;
  clear(): void;
}

// What the import of the v1 kept aside, in clear text: it lives as long as the space does.
export function archiveKey(userId: number): string {
  return `${ARCHIVE_PREFIX}${userId}`;
}

export function spacePrefix(userId: number): string {
  return `${SPACE_PREFIX}${userId}:`;
}

export function keysWithPrefix(storage: EnumerableStorage, prefix: string): string[] {
  const keys: string[] = [];
  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index);
    if (key !== null && key.startsWith(prefix)) keys.push(key);
  }
  return keys;
}

export function createMemoryStorage(): EnumerableStorage {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    key: (index) => [...items.keys()][index] ?? null,
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => {
      items.set(key, String(value));
    },
    removeItem: (key) => {
      items.delete(key);
    },
  };
}

// What a tab keeps when nothing may stay in the browser: it outlives a change of page and goes
// with the tab. What the storage of the tab does not take stays in this document.
export function createTabStorage(session: EnumerableStorage | null): EnumerableStorage {
  const overflow = createMemoryStorage();
  if (session === null) return overflow;
  const keys = (): string[] => [
    ...new Set([...keysWithPrefix(session, ''), ...keysWithPrefix(overflow, '')]),
  ];
  return {
    get length() {
      return keys().length;
    },
    key: (index) => keys()[index] ?? null,
    getItem: (key) => overflow.getItem(key) ?? session.getItem(key),
    setItem(key, value) {
      try {
        session.setItem(key, value);
        overflow.removeItem(key);
      } catch {
        overflow.setItem(key, value);
      }
    },
    removeItem(key) {
      overflow.removeItem(key);
      session.removeItem(key);
    },
  };
}

// Makes the target hold the space as the source does: the engine moves to memory when the browser
// is full, and the next document must find the whole of it.
function copyKeys(source: EnumerableStorage, target: EnumerableStorage, prefix: string): void {
  for (const key of keysWithPrefix(target, prefix)) target.removeItem(key);
  for (const key of keysWithPrefix(source, prefix)) {
    const text = source.getItem(key);
    if (text !== null) target.setItem(key, text);
  }
}

// `alsoCleared`: where the space of this account may have been left by another document.
export function createSpaceStorage(
  userId: number,
  initial: EnumerableStorage,
  ...alsoCleared: EnumerableStorage[]
): SpaceStorage {
  const prefix = spacePrefix(userId);
  let backing = initial;
  const backings = new Set([initial, ...alsoCleared]);
  return {
    getItem: (key) => backing.getItem(prefix + key),
    setItem: (key, value) => backing.setItem(prefix + key, value),
    removeItem: (key) => backing.removeItem(prefix + key),
    switchBacking(next) {
      if (next !== backing) copyKeys(backing, next, prefix);
      backing = next;
      backings.add(next);
    },
    clear() {
      for (const used of backings) {
        for (const key of keysWithPrefix(used, prefix)) used.removeItem(key);
        used.removeItem(archiveKey(userId));
      }
    },
  };
}

function idOf(key: string): number | null {
  const rest = key.slice(SPACE_PREFIX.length);
  const id = Number(rest.slice(0, rest.indexOf(':')));
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

type SpaceFate = 'remove' | 'keep';

interface StoredQueue {
  readonly pending: number;
  readonly touchedAt: number;
}

function storedQueueOf(text: string): StoredQueue | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  const record = value as { operations?: unknown; touchedAt?: unknown } | null;
  if (!Array.isArray(record?.operations)) return null;
  const touchedAt = typeof record.touchedAt === 'string' ? Date.parse(record.touchedAt) : NaN;
  return { pending: record.operations.length, touchedAt };
}

function createdAtOf(text: string): number {
  try {
    const record = JSON.parse(text) as { createdAt?: unknown } | null;
    return typeof record?.createdAt === 'string' ? Date.parse(record.createdAt) : NaN;
  } catch {
    return NaN;
  }
}

// A date nobody can read never expires: the space may hold something that was not sent.
function fateSince(touchedAt: number, now: number): SpaceFate {
  const expired = !Number.isNaN(touchedAt) && now - touchedAt > SPACE_LIFETIME_MS;
  return expired ? 'remove' : 'keep';
}

function fateOf(storage: EnumerableStorage, prefix: string, now: number): SpaceFate {
  const queueText = storage.getItem(prefix + QUEUE_KEY);
  const epochCopyText = storage.getItem(prefix + EPOCH_COPY_KEY);
  if (queueText === null) {
    return epochCopyText === null ? 'remove' : fateSince(createdAtOf(epochCopyText), now);
  }
  const queue = storedQueueOf(queueText);
  if (queue === null) return 'keep';
  if (queue.pending === 0 && epochCopyText === null) return 'remove';
  return fateSince(queue.touchedAt, now);
}

// FR-069: the spaces of other accounts go when they are synced or expired (30 days). An unreadable
// queue stays: nobody can tell whether it holds something that was not sent.
export function sweepSpaces(
  storage: EnumerableStorage,
  currentUserId: number,
  now: number,
): number[] {
  const others = new Set<number>();
  for (const key of keysWithPrefix(storage, SPACE_PREFIX)) {
    const id = idOf(key);
    if (id !== null && id !== currentUserId) others.add(id);
  }
  const swept: number[] = [];
  for (const id of others) if (sweepSpace(storage, id, now)) swept.push(id);
  return swept;
}

// Cleaning is never worth a boot: what cannot be read or removed stays for the next one.
function sweepSpace(storage: EnumerableStorage, userId: number, now: number): boolean {
  try {
    const prefix = spacePrefix(userId);
    if (fateOf(storage, prefix, now) === 'keep') return false;
    for (const key of keysWithPrefix(storage, prefix)) storage.removeItem(key);
    storage.removeItem(archiveKey(userId));
    return true;
  } catch {
    return false;
  }
}

export function sharedModeKey(userId: number): string {
  return `${SHARED_MODE_PREFIX}${userId}`;
}

interface StoredRecord {
  readonly format: 1;
  readonly [field: string]: unknown;
}

interface StoredOperations extends StoredRecord {
  readonly operations: readonly Operation[];
  readonly travelling?: Readonly<Record<string, number>>;
  readonly epochs?: Readonly<Record<string, number>>;
  readonly typed?: Readonly<Record<string, number>>;
}

function storedRecord<R extends StoredRecord>(storage: StorageLike, key: string): R | null {
  try {
    const record = JSON.parse(storage.getItem(key) ?? 'null') as R | null;
    return record?.format === 1 ? record : null;
  } catch {
    return null;
  }
}

const operationsOf = (record: StoredOperations | null): readonly Operation[] =>
  Array.isArray(record?.operations) ? record.operations : [];

// A later epoch knows of a reset; within one, a higher revision knows of more changes.
function knowsLess(copy: StoredRecord | null, other: StoredRecord | null): boolean {
  if (other === null) return false;
  if (copy === null) return true;
  const epochs = Number(copy.epoch) - Number(other.epoch);
  return epochs === 0 ? Number(copy.revision) < Number(other.revision) : epochs < 0;
}

const covers = (next: unknown, previous: unknown): boolean => next === true || previous !== true;

// What only accumulates, as `enqueue` joins it: the older change is not dropped unless the newer
// one of its field says all it said.
const ACCUMULATED: Readonly<Record<string, readonly string[]>> = {
  'exercise.assist': ['assisted', 'solutionSeen'],
  'exercise.prediction': ['correct'],
  'workshop.prediction': ['correct'],
  'checkpoint.answer': ['passed'],
};

function carries(newer: Operation, older: Operation): boolean {
  const [next, previous] = [newer, older] as unknown as Record<string, unknown>[];
  if (older.type === 'exercise.hints') return Number(next.revealed) >= older.revealed;
  return (ACCUMULATED[older.type] ?? []).every((field) => covers(next[field], previous[field]));
}

// Both queues, oldest first, without what one side replaced: a change the other side does not have,
// with a newer one of the same field that carries it.
function joinOperations(
  kept: readonly Operation[],
  added: readonly Operation[],
): readonly Operation[] {
  const replacedBy = (side: readonly Operation[]) => {
    const ids = new Set(side.map((operation) => operation.id));
    return (operation: Operation): boolean =>
      !ids.has(operation.id) &&
      side.some(
        (other) =>
          fieldKeyOf(other) === fieldKeyOf(operation) &&
          other.at > operation.at &&
          carries(other, operation),
      );
  };
  const keptIds = new Set(kept.map((operation) => operation.id));
  const replacedByKept = replacedBy(kept);
  const replacedByAdded = replacedBy(added);
  return [...kept, ...added.filter((operation) => !keptIds.has(operation.id))]
    .filter((operation) => !replacedByKept(operation) && !replacedByAdded(operation))
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

function joinQueues(
  into: StoredOperations | null,
  from: StoredOperations,
  operations: readonly Operation[],
): StoredOperations {
  const travelling = { ...into?.travelling };
  for (const [id, until] of Object.entries(from.travelling ?? {}))
    travelling[id] = Math.max(until, travelling[id] ?? 0);
  return {
    ...from,
    touchedAt: [into?.touchedAt, from.touchedAt].map(String).sort().at(-1),
    operations,
    travelling,
    epochs: { ...into?.epochs, ...from.epochs },
    typed: { ...into?.typed, ...from.typed },
  };
}

// The queue and what a reset set aside: what a merge must not lose.
const OPERATION_KEYS: readonly string[] = [QUEUE_KEY, EPOCH_COPY_KEY];

// A record nobody understands may hold something not sent: it is neither removed nor written over.
function unreadableKeys(storage: StorageLike): readonly string[] {
  return OPERATION_KEYS.filter(
    (key) =>
      storage.getItem(key) !== null &&
      !Array.isArray(storedRecord<StoredOperations>(storage, key)?.operations),
  );
}

// What the merge writes in the target, by key without the prefix.
function mergedRecords(source: StorageLike, target: StorageLike): Map<string, StoredOperations> {
  const sourceCopy = storedRecord(source, COPY_KEY);
  const targetCopy = storedRecord(target, COPY_KEY);
  const merged = new Map<string, StoredOperations>();
  const stored = (key: string) => storedRecord<StoredOperations>(target, key);
  const setAside = storedRecord<StoredOperations>(source, EPOCH_COPY_KEY);
  if (setAside !== null) {
    const into = merged.get(EPOCH_COPY_KEY) ?? stored(EPOCH_COPY_KEY);
    const operations = joinOperations(operationsOf(into), operationsOf(setAside));
    merged.set(EPOCH_COPY_KEY, { ...setAside, ...into, operations });
  }
  const queue = storedRecord<StoredOperations>(source, QUEUE_KEY);
  if (queue === null) return merged;
  // What was queued before a reset the target knows of is set aside, as the engine does.
  const beforeReset =
    sourceCopy !== null &&
    targetCopy !== null &&
    Number(sourceCopy.epoch) < Number(targetCopy.epoch);
  const key = beforeReset ? EPOCH_COPY_KEY : QUEUE_KEY;
  const into = merged.get(key) ?? stored(key);
  const operations = joinOperations(operationsOf(into), operationsOf(queue));
  merged.set(
    key,
    beforeReset
      ? {
          format: 1,
          epoch: sourceCopy.epoch,
          createdAt: queue.touchedAt,
          ...into,
          operations,
        }
      : joinQueues(into, queue, operations),
  );
  return merged;
}

function operationIds(storage: StorageLike): Set<string> {
  return new Set(
    OPERATION_KEYS.flatMap((key) =>
      operationsOf(storedRecord<StoredOperations>(storage, key)).map((operation) => operation.id),
    ),
  );
}

// Writes the merge and returns the ids of the source that another tab left out of the target.
function writeMerge(
  source: EnumerableStorage,
  target: EnumerableStorage,
  userId: number,
): string[] {
  const prefix = spacePrefix(userId);
  const [from, into] = [source, target].map((storage) => createSpaceStorage(userId, storage));
  const sourceIsBehind = knowsLess(storedRecord(from, COPY_KEY), storedRecord(into, COPY_KEY));
  const records = mergedRecords(from, into);
  const kept = new Set([...records.values()].flatMap(operationsOf).map(({ id }) => id));
  const replaced = [...operationIds(from)].filter((id) => !kept.has(id));
  for (const [name, record] of records) target.setItem(prefix + name, JSON.stringify(record));
  for (const key of keysWithPrefix(source, prefix)) {
    const name = key.slice(prefix.length);
    if (OPERATION_KEYS.includes(name) || (sourceIsBehind && target.getItem(key) !== null)) continue;
    const text = source.getItem(key);
    if (text !== null) target.setItem(key, text);
  }
  // Read again: a tab that writes at the same time may have written over the merge.
  const arrived = operationIds(into);
  return [...operationIds(from)].filter((id) => !arrived.has(id) && !replaced.includes(id));
}

// Takes from the source what arrived: only the operations in `missing` stay.
function leaveOnly(source: StorageLike, missing: readonly string[]): void {
  for (const key of OPERATION_KEYS) {
    const record = storedRecord<StoredOperations>(source, key);
    if (record === null) continue;
    const operations = operationsOf(record).filter(({ id }) => missing.includes(id));
    source.setItem(key, JSON.stringify({ ...record, operations }));
  }
}

// Joins what one storage holds of a space into another: the queues field by field, the rest from
// the side that knows more. False when something of the source did not get to the target.
export function mergeSpace(
  source: EnumerableStorage,
  target: EnumerableStorage,
  userId: number,
  afterwards: 'remove' | 'keep' = 'remove',
): boolean {
  const prefix = spacePrefix(userId);
  if (keysWithPrefix(source, prefix).length === 0) return true;
  const [from, into] = [source, target].map((storage) => createSpaceStorage(userId, storage));
  if (unreadableKeys(into).length > 0) return false;
  const unreadable = unreadableKeys(from).map((key) => prefix + key);
  let missing: string[];
  try {
    missing = writeMerge(source, target, userId);
    if (missing.length > 0) missing = writeMerge(source, target, userId);
  } catch {
    return false;
  }
  if (afterwards === 'remove') {
    if (missing.length > 0) leaveOnly(from, missing);
    else
      for (const key of keysWithPrefix(source, prefix))
        if (!unreadable.includes(key)) source.removeItem(key);
  }
  return missing.length === 0;
}

export function queuedIds(storage: EnumerableStorage, userId: number): string[] {
  const queue = storedRecord<StoredOperations>(createSpaceStorage(userId, storage), QUEUE_KEY);
  return operationsOf(queue).map((operation) => operation.id);
}
