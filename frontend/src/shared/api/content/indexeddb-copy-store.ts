import type { ContentCopy, ContentCopyStore } from './content-copy';

export const COPY_DATABASE = 'taller-contenido';
export const COPY_DATABASE_VERSION = 1;
export const COPY_OBJECT_STORE = 'copia';
export const COPY_KEY = 'ultima';

export interface IndexedDbCopyStoreOptions {
  readonly factory: () => IDBFactory | undefined;
  readonly limitMs: number;
}

// Every operation settles: with the fallback when the store fails, is missing or does not answer
// within limitMs (FR-019). Its timer does nothing once the operation settled: the harness of
// boot-check runs every queued timer on flush() and never cancels one.
function settleWithin<T>(
  limitMs: number,
  fallback: T,
  work: (finish: (value: T) => void) => void,
): Promise<T> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value: T): void => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    setTimeout(() => finish(fallback), limitMs);
    try {
      work(finish);
    } catch {
      finish(fallback);
    }
  });
}

export function createIndexedDbCopyStore({
  factory,
  limitMs,
}: IndexedDbCopyStoreOptions): ContentCopyStore {
  function run<T>(
    mode: IDBTransactionMode,
    operate: (store: IDBObjectStore) => IDBRequest,
    resultOf: (request: IDBRequest) => T,
    fallback: T,
  ): Promise<T> {
    return settleWithin(limitMs, fallback, (finish) => {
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
          const request = operate(transaction.objectStore(COPY_OBJECT_STORE));
          transaction.oncomplete = () => {
            database.close();
            finish(resultOf(request));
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
    });
  }

  return {
    read: () =>
      run<unknown>(
        'readonly',
        (store) => store.get(COPY_KEY),
        (request) => request.result ?? null,
        null,
      ),
    write: (copy: ContentCopy) =>
      run(
        'readwrite',
        (store) => store.put(copy, COPY_KEY),
        () => true,
        false,
      ),
    clear: () =>
      run(
        'readwrite',
        (store) => store.delete(COPY_KEY),
        () => true,
        false,
      ),
  };
}
