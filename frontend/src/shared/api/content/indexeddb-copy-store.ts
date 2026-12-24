import { isPlainObject } from '../../lib/is-plain-object';
import type { ContentCopy, ContentCopyStore, StoredCopy } from './content-copy';
import { harnessToCarry, withHarness } from './harness-copy';

export const COPY_DATABASE = 'taller-contenido';
export const COPY_DATABASE_VERSION = 1;
export const COPY_OBJECT_STORE = 'copia';
export const COPY_KEY = 'ultima';
export const COPY_MARK_KEY = 'marca';

export interface IndexedDbCopyStoreOptions {
  readonly factory: () => IDBFactory | undefined;
  readonly limitMs: number;
}

export interface ContentCopyUpdates {
  update(change: (record: unknown) => ContentCopy | null): Promise<boolean>;
}

// Every operation settles: with the fallback when the store fails, is missing or does not answer
// within limitMs (FR-019). Its timer does nothing once the operation settled: the harness of
// boot-check runs every queued timer on flush() and never cancels one.
function settleWithin<T>(
  limitMs: number,
  fallback: T,
  work: (finish: (value: T) => void) => void,
  onLimit: () => void,
): Promise<T> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value: T): void => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    setTimeout(() => {
      if (settled) return;
      onLimit();
      finish(fallback);
    }, limitMs);
    try {
      work(finish);
    } catch {
      finish(fallback);
    }
  });
}

function markOf(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

// Without room for the new mark it still deletes: a stale copy is worse than a stale mark.
function forget(store: IDBObjectStore): string | null {
  store.delete(COPY_KEY);
  const mark = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  try {
    store.put(mark, COPY_MARK_KEY);
    return mark;
  } catch {
    return null;
  }
}

function readCopy(store: IDBObjectStore): () => StoredCopy {
  const record = store.get(COPY_KEY);
  const mark = store.get(COPY_MARK_KEY);
  return () => ({ record: record.result ?? null, mark: markOf(mark.result) });
}

// Reads and writes inside the caller's transaction, so no other write lands in between.
function rewriteRecord(
  store: IDBObjectStore,
  transaction: IDBTransaction,
  change: (record: unknown) => ContentCopy | null,
): () => boolean {
  let wrote = false;
  const stored = store.get(COPY_KEY);
  stored.onsuccess = () => {
    try {
      const next = change(stored.result ?? null);
      if (next === null) return;
      store.put(next, COPY_KEY);
      wrote = true;
    } catch {
      transaction.abort();
    }
  };
  return () => wrote;
}

function writeCopy(copy: ContentCopy, expected: string | null) {
  return (store: IDBObjectStore, transaction: IDBTransaction): (() => boolean) => {
    let saved = false;
    let rewritten = (): boolean => false;
    const forgetOtherVersion = (): void => {
      const stored = store.get(COPY_KEY);
      stored.onsuccess = () => {
        saved = isPlainObject(stored.result) && stored.result.version === copy.version;
        if (!saved) forget(store);
      };
    };
    const current = store.get(COPY_MARK_KEY);
    current.onsuccess = () => {
      if (markOf(current.result) !== expected) {
        forgetOtherVersion();
        return;
      }
      rewritten = rewriteRecord(store, transaction, (previous) =>
        withHarness(copy, harnessToCarry(previous)),
      );
    };
    return () => saved || rewritten();
  };
}

function clearCopy(store: IDBObjectStore): () => string | null {
  const mark = forget(store);
  return () => mark;
}

export function createIndexedDbCopyStore({
  factory,
  limitMs,
}: IndexedDbCopyStoreOptions): ContentCopyStore & ContentCopyUpdates {
  // Older Safari may leave every operation without an answer: it is waited for only once, until
  // something answers.
  let answers = true;

  function run<T>(
    mode: IDBTransactionMode,
    operate: (store: IDBObjectStore, transaction: IDBTransaction) => () => T,
    fallback: T,
  ): Promise<T> {
    const work = (settle: (value: T) => void): void => {
      const finish = (value: T): void => {
        answers = true;
        settle(value);
      };
      const indexedDb = factory();
      if (indexedDb === undefined) {
        finish(fallback);
        return;
      }
      const opening = indexedDb.open(COPY_DATABASE, COPY_DATABASE_VERSION);
      opening.onupgradeneeded = () => {
        opening.result.createObjectStore(COPY_OBJECT_STORE);
      };
      opening.onerror = () => finish(fallback);
      opening.onblocked = () => finish(fallback);
      opening.onsuccess = () => {
        const database = opening.result;
        try {
          const transaction = database.transaction(COPY_OBJECT_STORE, mode);
          const result = operate(transaction.objectStore(COPY_OBJECT_STORE), transaction);
          transaction.oncomplete = () => {
            database.close();
            finish(result());
          };
          transaction.onabort = () => {
            database.close();
            finish(fallback);
          };
        } catch {
          database.close();
          finish(fallback);
        }
      };
    };
    return settleWithin(answers ? limitMs : 0, fallback, work, () => {
      answers = false;
    });
  }

  return {
    read: () => run('readonly', readCopy, { record: null, mark: null }),
    write: (copy, mark) => run('readwrite', writeCopy(copy, mark), false),
    clear: () => run('readwrite', clearCopy, null),
    update: (change) =>
      run('readwrite', (store, transaction) => rewriteRecord(store, transaction, change), false),
  };
}
