import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ContentCopy } from './content-copy';
import { createFakeIndexedDb, type OpenBehavior } from './fake-indexed-db';
import { createIndexedDbCopyStore } from './indexeddb-copy-store';

const LIMIT_MS = 3_000;

const COPY = {
  format: 1,
  version: 'a'.repeat(32),
  confirmedAt: '2026-10-07T18:00:00.000Z',
  portions: {},
} as unknown as ContentCopy;

function storeOver(open: OpenBehavior = 'answer') {
  const fake = createFakeIndexedDb(open);
  const store = createIndexedDbCopyStore({ factory: () => fake.factory, limitMs: LIMIT_MS });
  return { fake, store };
}

describe('the copy store over IndexedDB', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('writes the copy under one key, reads it back and clears it', async () => {
    const { fake, store } = storeOver();
    expect(await store.read()).toBeNull();
    expect(await store.write(COPY)).toBe(true);
    expect(fake.records.size).toBe(1);
    expect(await store.read()).toEqual(COPY);
    expect(await store.clear()).toBe(true);
    expect(await store.read()).toBeNull();
    expect(fake.upgrades).toEqual(['copia']);
    expect(fake.counts.closed).toBe(fake.counts.opened);
  });

  it('answers false and keeps the previous copy when a write aborts', async () => {
    const { fake, store } = storeOver();
    await store.write(COPY);
    fake.failWrites = true;
    expect(await store.write({ ...COPY, version: 'b'.repeat(32) })).toBe(false);
    expect(await store.clear()).toBe(false);
    fake.failWrites = false;
    expect(await store.read()).toEqual(COPY);
  });

  it.each(['error', 'blocked'] as const)(
    'settles with the fallback when opening ends in %s',
    async (open) => {
      const { store } = storeOver(open);
      expect(await store.read()).toBeNull();
      expect(await store.write(COPY)).toBe(false);
      expect(await store.clear()).toBe(false);
    },
  );

  it('settles at the limit when the database never answers', async () => {
    const { store } = storeOver('silent');
    let read: unknown = 'pending';
    void store.read().then((value) => {
      read = value;
    });
    await vi.advanceTimersByTimeAsync(LIMIT_MS - 1);
    expect(read).toBe('pending');
    await vi.advanceTimersByTimeAsync(1);
    expect(read).toBeNull();
  });

  it('settles with the fallback without IndexedDB, or when reaching it throws', async () => {
    const missing = createIndexedDbCopyStore({ factory: () => undefined, limitMs: LIMIT_MS });
    const blocked = createIndexedDbCopyStore({
      factory: () => {
        throw new DOMException('IndexedDB is blocked', 'SecurityError');
      },
      limitMs: LIMIT_MS,
    });
    expect(await missing.read()).toBeNull();
    expect(await missing.write(COPY)).toBe(false);
    expect(await blocked.read()).toBeNull();
    expect(await blocked.clear()).toBe(false);
  });
});
