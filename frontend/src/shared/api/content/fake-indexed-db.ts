export type OpenBehavior = 'answer' | 'error' | 'blocked' | 'silent';

export interface FakeIndexedDb {
  readonly factory: IDBFactory;
  readonly records: Map<string, unknown>;
  readonly upgrades: string[];
  readonly counts: { opened: number; closed: number };
  failWrites: boolean;
  throwOnPut: boolean;
  openDelayMs: number;
}

interface Handlers {
  onsuccess: (() => void) | null;
  onerror: (() => void) | null;
  onblocked: (() => void) | null;
  onupgradeneeded: (() => void) | null;
}

interface FakeRequest {
  result: unknown;
  onsuccess: (() => void) | null;
}

export function createFakeIndexedDb(open: OpenBehavior = 'answer'): FakeIndexedDb {
  const stores = new Set<string>();
  const records = new Map<string, unknown>();
  const upgrades: string[] = [];
  const counts = { opened: 0, closed: 0 };
  const failures = { failWrites: false, throwOnPut: false, openDelayMs: 0 };
  // Transactions over one store run one after another, as readwrite ones do in a browser.
  let previous = Promise.resolve();

  function transaction(mode: IDBTransactionMode) {
    const pending: { request: FakeRequest; run: () => unknown }[] = [];
    let aborted = false;
    const handlers = {
      oncomplete: null as (() => void) | null,
      onabort: null as (() => void) | null,
      abort() {
        aborted = true;
      },
    };
    const request = (run: () => unknown): FakeRequest => {
      const queued: FakeRequest = { result: undefined, onsuccess: null };
      pending.push({ request: queued, run });
      return queued;
    };
    const objectStore = () => ({
      get: (key: string) => request(() => records.get(key)),
      put: (value: unknown, key: string) => {
        if (failures.throwOnPut) throw new DOMException('Quota exceeded', 'QuotaExceededError');
        return request(() => records.set(key, structuredClone(value)));
      },
      delete: (key: string) => request(() => records.delete(key)),
    });
    previous = previous.then(async () => {
      const before = new Map(records);
      for (let next = pending.shift(); next !== undefined && !aborted; next = pending.shift()) {
        await Promise.resolve();
        if (mode === 'readwrite' && failures.failWrites) {
          aborted = true;
          break;
        }
        next.request.result = next.run();
        next.request.onsuccess?.();
      }
      if (!aborted) {
        handlers.oncomplete?.();
        return;
      }
      records.clear();
      for (const [key, value] of before) records.set(key, value);
      handlers.onabort?.();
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
      const answer = () => {
        if (open === 'silent') return;
        if (open === 'error') return request.onerror?.();
        if (open === 'blocked') return request.onblocked?.();
        if (stores.size === 0) request.onupgradeneeded?.();
        request.onsuccess?.();
      };
      if (failures.openDelayMs > 0) setTimeout(answer, failures.openDelayMs);
      else queueMicrotask(answer);
      return request;
    },
  } as unknown as IDBFactory;

  return Object.assign(failures, { factory, records, upgrades, counts });
}
