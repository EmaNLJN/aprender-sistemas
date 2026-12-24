import { afterEach, describe, expect, it } from 'vitest';
import { bindProgressStorage, type ProgressPersistence } from './progress-storage';
import { openVersionedStore, type StorageLike } from './versioned-storage';

function mapStorage(
  entries: Record<string, string> = {},
): StorageLike & { items: Map<string, string> } {
  const items = new Map(Object.entries(entries));
  return {
    items,
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => {
      items.set(key, value);
    },
    removeItem: (key) => {
      items.delete(key);
    },
  };
}

const parse = (raw: unknown) => ({ state: raw as { n: number }, dropped: 0 });
const blank = () => ({ n: 0 });

function bind(storage: StorageLike, persistence: ProgressPersistence): void {
  bindProgressStorage({ storage, persistence: () => persistence });
}

afterEach(() => bindProgressStorage(null));

describe('openVersionedStore with the progress binding', () => {
  it('reads and writes the bound storage when it persists in the browser', () => {
    const space = mapStorage({ k: '{"n":1}' });
    bind(space, 'browser');
    const store = openVersionedStore('k', { blank, parse });
    expect(store.load()).toMatchObject({
      status: 'loaded',
      state: { n: 1 },
      writable: true,
    });
    expect(store.write({ n: 2 })).toEqual({ saved: true, state: { n: 2 } });
    expect(space.items.get('k')).toBe('{"n":2}');
  });

  it('reads what is in memory and never writes it in the shared mode', () => {
    const memory = mapStorage({ k: '{"n":3}' });
    bind(memory, 'memory');
    const store = openVersionedStore('k', { blank, parse });
    expect(store.load()).toMatchObject({
      status: 'loaded',
      state: { n: 3 },
      writable: false,
    });
    expect(store.write({ n: 4 })).toEqual({ saved: false, state: { n: 4 } });
    expect(memory.items.get('k')).toBe('{"n":3}');
  });

  it('reports unavailable, as today, when the browser blocks storage, but keeps the state it read', () => {
    bind(mapStorage({ k: '{"n":5}' }), 'blocked');
    const store = openVersionedStore('k', { blank, parse });
    expect(store.load()).toMatchObject({
      status: 'unavailable',
      state: { n: 5 },
      writable: false,
    });
  });

  it('stays without writing after a reset in the shared mode', () => {
    const memory = mapStorage({ k: '{"n":6}' });
    bind(memory, 'memory');
    const store = openVersionedStore('k', { blank, parse });
    store.load();
    expect(store.remove()).toBe(true);
    expect(store.write({ n: 7 })).toEqual({ saved: false, state: { n: 7 } });
    expect(memory.items.has('k')).toBe(false);
  });

  it('says a write is not saved once the progress moved to memory', () => {
    const storage = mapStorage({ k: '{"n":1}' });
    let persistence: ProgressPersistence = 'browser';
    bindProgressStorage({ storage, persistence: () => persistence });
    const store = openVersionedStore('k', { blank, parse });
    store.load();

    persistence = 'blocked';

    expect(store.write({ n: 2 })).toEqual({ saved: false, state: { n: 2 } });
    expect(storage.items.get('k')).toBe('{"n":2}');
  });

  it('uses localStorage, as today, when nothing is bound', () => {
    const store = openVersionedStore('k', {
      blank,
      parse,
      storage: mapStorage(),
    });
    expect(store.load()).toMatchObject({ status: 'empty', writable: true });
  });
});
