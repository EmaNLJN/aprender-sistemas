import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COPY_FORMAT, type ContentCopy } from './content-copy';
import { createFakeIndexedDb } from './fake-indexed-db';
import { createIndexedDbCopyStore } from './indexeddb-copy-store';

const LIMIT_MS = 3_000;
const COPY = {
  format: COPY_FORMAT,
  version: 'a'.repeat(32),
  confirmedAt: '2026-10-07T18:00:00.000Z',
  portions: {},
} as unknown as ContentCopy;
const NEXT = { ...COPY, version: 'b'.repeat(32) } as ContentCopy;
const HARNESS = { etag: '"h"', data: { rust: '{{code}}', go: '{{code}}' } };
const WITH_HARNESS = { ...COPY, portions: { harness: HARNESS } } as unknown as ContentCopy;

function storeOver() {
  const fake = createFakeIndexedDb();
  const store = createIndexedDbCopyStore({ factory: () => fake.factory, limitMs: LIMIT_MS });
  return { fake, store };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('write of the copy store and the template of the previous copy (A4 FR-029)', () => {
  it('keeps the template of the record that the new copy replaces', async () => {
    const { store } = storeOver();
    await store.write(WITH_HARNESS, null);

    expect(await store.write(NEXT, null)).toBe(true);

    expect((await store.read()).record).toEqual({ ...NEXT, portions: { harness: HARNESS } });
  });

  it('adds nothing without a previous copy', async () => {
    const { store } = storeOver();

    await store.write(COPY, null);

    expect((await store.read()).record).toEqual(COPY);
  });

  it('does not bring the template back after a clear made in between', async () => {
    const { store } = storeOver();
    await store.write(WITH_HARNESS, null);
    const { mark: stale } = await store.read();
    await store.clear();

    expect(await store.write(NEXT, stale)).toBe(false);

    expect((await store.read()).record).toBeNull();
  });
});

describe('update of the copy store, read and write in one transaction (A4 FR-029)', () => {
  it('hands the stored record to the change and writes what it returns', async () => {
    const { fake, store } = storeOver();
    await store.write(COPY, null);
    const seen: unknown[] = [];

    const wrote = await store.update((record) => {
      seen.push(record);
      return NEXT;
    });

    expect(wrote).toBe(true);
    expect(seen).toEqual([COPY]);
    expect((await store.read()).record).toEqual(NEXT);
    expect(fake.counts.closed).toBe(fake.counts.opened);
  });

  it('hands null after a clear, and writes nothing when the change returns null', async () => {
    const { fake, store } = storeOver();
    await store.write(COPY, null);
    await store.clear();
    const seen: unknown[] = [];

    const wrote = await store.update((record) => {
      seen.push(record);
      return null;
    });

    expect(wrote).toBe(false);
    expect(seen).toEqual([null]);
    expect((await store.read()).record).toBeNull();
    expect(fake.counts.closed).toBe(fake.counts.opened);
  });

  it('leaves no room for another write between its read and its own', async () => {
    const { store } = storeOver();
    await store.write(COPY, null);

    const updated = store.update((record) => ({ ...(record as ContentCopy), confirmedAt: 'new' }));
    const cleared = store.clear();
    await Promise.all([updated, cleared]);

    expect((await store.read()).record).toBeNull();
  });

  it.each(['failWrites', 'throwOnPut'] as const)(
    'answers false and keeps the record with %s',
    async (failure) => {
      const { fake, store } = storeOver();
      await store.write(COPY, null);
      fake[failure] = true;

      expect(await store.update(() => NEXT)).toBe(false);

      fake[failure] = false;
      expect((await store.read()).record).toEqual(COPY);
    },
  );
});
