import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COPY_FORMAT, type ContentCopy } from './content-copy';
import { createFakeIndexedDb, type OpenBehavior } from './fake-indexed-db';
import { createIndexedDbCopyStore } from './indexeddb-copy-store';

const LIMIT_MS = 3_000;

const COPY = {
  format: COPY_FORMAT,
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
    expect(await store.read()).toEqual({ record: null, mark: null });
    expect(await store.write(COPY, null)).toBe(true);
    expect(fake.records.size).toBe(1);
    expect(await store.read()).toEqual({ record: COPY, mark: null });
    const mark = await store.clear();
    expect(mark).toEqual(expect.any(String));
    expect(await store.read()).toEqual({ record: null, mark });
    expect(await store.write(COPY, mark)).toBe(true);
    expect(await store.clear()).not.toBe(mark);
    expect(fake.upgrades).toEqual(['copia']);
    expect(fake.counts.closed).toBe(fake.counts.opened);
  });

  it('answers false and keeps the previous copy when a write aborts', async () => {
    const { fake, store } = storeOver();
    await store.write(COPY, null);
    fake.failWrites = true;
    expect(await store.write({ ...COPY, version: 'b'.repeat(32) }, null)).toBe(false);
    expect(await store.clear()).toBeNull();
    fake.failWrites = false;
    expect(await store.read()).toEqual({ record: COPY, mark: null });
  });

  it.each(['error', 'blocked'] as const)(
    'settles with the fallback when opening ends in %s',
    async (open) => {
      const { store } = storeOver(open);
      expect(await store.read()).toEqual({ record: null, mark: null });
      expect(await store.write(COPY, null)).toBe(false);
      expect(await store.clear()).toBeNull();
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
    expect(read).toEqual({ record: null, mark: null });
  });

  it('waits again for a database that answered, even if it was late', async () => {
    const { fake, store } = storeOver();
    await store.write(COPY, null);
    fake.openDelayMs = LIMIT_MS + 500;
    const late = store.read();
    await vi.advanceTimersByTimeAsync(LIMIT_MS);
    expect(await late).toEqual({ record: null, mark: null });
    await vi.advanceTimersByTimeAsync(500);
    fake.openDelayMs = 300;
    const next = store.read();
    await vi.advanceTimersByTimeAsync(300);
    expect(await next).toEqual({ record: COPY, mark: null });
  });

  it('keeps the copy of the same version that another tab saved', async () => {
    const { store } = storeOver();
    const mark = await store.clear();
    expect(await store.write(COPY, mark)).toBe(true);
    expect(await store.write(COPY, 'an older mark')).toBe(true);
    expect(await store.read()).toEqual({ record: COPY, mark });
  });

  it('waits only once for a database that never answers', async () => {
    const { store } = storeOver('silent');
    const read = store.read();
    await vi.advanceTimersByTimeAsync(LIMIT_MS);
    await read;
    let settled = 0;
    void store.clear().then(() => (settled += 1));
    void store.write(COPY, null).then(() => (settled += 1));
    await vi.advanceTimersByTimeAsync(1);
    expect(settled).toBe(2);
  });

  it('settles with the fallback without IndexedDB, or when reaching it throws', async () => {
    const missing = createIndexedDbCopyStore({ factory: () => undefined, limitMs: LIMIT_MS });
    const blocked = createIndexedDbCopyStore({
      factory: () => {
        throw new DOMException('IndexedDB is blocked', 'SecurityError');
      },
      limitMs: LIMIT_MS,
    });
    expect(await missing.read()).toEqual({ record: null, mark: null });
    expect(await missing.write(COPY, null)).toBe(false);
    expect(await blocked.read()).toEqual({ record: null, mark: null });
    expect(await blocked.clear()).toBeNull();
  });

  it('refuses the write of who read before a clear, and forgets what was stored since', async () => {
    const { store } = storeOver();
    const { mark: stale } = await store.read();
    const current = await store.clear();
    expect(await store.write(COPY, current)).toBe(true);
    expect(await store.write({ ...COPY, version: 'b'.repeat(32) }, stale)).toBe(false);
    const after = await store.read();
    expect(after.record).toBeNull();
    expect(after.mark).not.toBe(current);
  });

  it('compares the mark inside the transaction that writes', async () => {
    const { store } = storeOver();
    const writtenFirst = store.write(COPY, null);
    const clearedAfter = store.clear();
    await Promise.all([writtenFirst, clearedAfter]);
    expect((await store.read()).record).toBeNull();

    const { mark } = await store.read();
    const clearedFirst = store.clear();
    const writtenAfter = store.write(COPY, mark);
    expect(await writtenAfter).toBe(false);
    await clearedFirst;
    expect((await store.read()).record).toBeNull();
  });

  it('still deletes the copy when there is no room for the new mark, and does not throw on a put', async () => {
    const { fake, store } = storeOver();
    await store.write(COPY, null);
    fake.throwOnPut = true;
    expect(await store.clear()).toBeNull();
    expect((await store.read()).record).toBeNull();
    expect(await store.write(COPY, null)).toBe(false);
    expect(fake.records.size).toBe(0);
  });
});
