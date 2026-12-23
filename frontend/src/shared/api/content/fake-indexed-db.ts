export type OpenBehavior = 'answer' | 'error' | 'blocked' | 'silent';

export interface FakeIndexedDb {
  readonly factory: IDBFactory;
  readonly records: Map<string, unknown>;
  readonly upgrades: string[];
  readonly counts: { opened: number; closed: number };
  failWrites: boolean;
}

interface Handlers {
  onsuccess: (() => void) | null;
  onerror: (() => void) | null;
  onblocked: (() => void) | null;
  onupgradeneeded: (() => void) | null;
}

interface FakeTransaction {
  oncomplete: (() => void) | null;
  onabort: (() => void) | null;
}

export function createFakeIndexedDb(open: OpenBehavior = 'answer'): FakeIndexedDb {
  const stores = new Set<string>();
  const records = new Map<string, unknown>();
  const upgrades: string[] = [];
  const counts = { opened: 0, closed: 0 };

  const state = { failWrites: false };

  function transaction(mode: IDBTransactionMode) {
    const handlers: FakeTransaction = { oncomplete: null, onabort: null };
    const request = (run: () => unknown) => {
      const pending = { result: undefined as unknown };
      queueMicrotask(() => {
        if (mode === 'readwrite' && state.failWrites) {
          handlers.onabort?.();
          return;
        }
        pending.result = run();
        handlers.oncomplete?.();
      });
      return pending;
    };
    const objectStore = () => ({
      get: (key: string) => request(() => records.get(key)),
      put: (value: unknown, key: string) =>
        request(() => {
          records.set(key, structuredClone(value));
          return key;
        }),
      delete: (key: string) =>
        request(() => {
          records.delete(key);
          return undefined;
        }),
    });
    return Object.assign(handlers, { objectStore });
  }

  const database = {
    createObjectStore(name: string) {
      stores.add(name);
      upgrades.push(name);
    },
    transaction(name: string, mode: IDBTransactionMode) {
      if (!stores.has(name)) throw new DOMException('No such store', 'NotFoundError');
      return transaction(mode);
    },
    close() {
      counts.closed += 1;
    },
  };

  const factory = {
    open() {
      counts.opened += 1;
      const request: Handlers & { result: unknown } = {
        result: database,
        onsuccess: null,
        onerror: null,
        onblocked: null,
        onupgradeneeded: null,
      };
      queueMicrotask(() => {
        if (open === 'silent') return;
        if (open === 'error') return request.onerror?.();
        if (open === 'blocked') return request.onblocked?.();
        if (stores.size === 0) request.onupgradeneeded?.();
        request.onsuccess?.();
      });
      return request;
    },
  } as unknown as IDBFactory;

  return {
    factory,
    records,
    upgrades,
    counts,
    get failWrites() {
      return state.failWrites;
    },
    set failWrites(value: boolean) {
      state.failWrites = value;
    },
  };
}
