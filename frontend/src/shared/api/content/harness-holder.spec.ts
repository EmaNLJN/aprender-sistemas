import { describe, expect, it } from 'vitest';
import curriculum from '../../../../../build/curriculum.json';
import { COPY_FORMAT, type ContentCopy } from './content-copy';
import { createFakeIndexedDb } from './fake-indexed-db';
import { harnessOf, type CopiedHarness } from './harness-copy';
import { HARNESS_PATH, createHarnessHolder } from './harness-holder';
import { createIndexedDbCopyStore } from './indexeddb-copy-store';
import { PORTION_NAMES, type PortionName } from './portions';

const OLD: CopiedHarness = {
  etag: '"11111111111111111111111111111111"',
  data: { rust: 'old rust {{code}}\n', go: 'old go {{code}}\n' },
};
const NEW: CopiedHarness = {
  etag: '"22222222222222222222222222222222"',
  data: { rust: 'new rust {{code}}\n', go: 'new go {{code}}\n' },
};

type Reply = { status: number; body?: string; etag?: string } | 'network-error';

const DOWNLOAD_NEW: Reply = { status: 200, body: JSON.stringify(NEW.data), etag: NEW.etag };

function realPortion(name: PortionName): unknown {
  const [group = '', slice] = name.split('.');
  const value = (curriculum as Record<string, unknown>)[group];
  return slice === undefined ? value : (value as Record<string, unknown>)[slice];
}

function usableRecord(extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    format: COPY_FORMAT,
    version: 'a'.repeat(32),
    confirmedAt: '2026-10-07T18:00:00.000Z',
    portions: {
      ...Object.fromEntries(
        PORTION_NAMES.map((name) => [name, { etag: `"${name}"`, data: realPortion(name) }]),
      ),
      ...extra,
    },
  };
}

function fakeFetch(...replies: Reply[]) {
  const calls: { input: string; headers: Record<string, string> }[] = [];
  const fetch = async (input: string, init: RequestInit) => {
    const reply = replies[Math.min(calls.length, replies.length - 1)];
    calls.push({ input, headers: { ...(init.headers as Record<string, string>) } });
    if (reply === undefined || reply === 'network-error') throw new TypeError('Failed to fetch');
    return {
      status: reply.status,
      headers: new Headers(reply.etag === undefined ? {} : { ETag: reply.etag }),
      text: async () => reply.body ?? '',
    };
  };
  return { fetch, calls };
}

function fakeCopies(record: unknown) {
  const written: ContentCopy[] = [];
  let reads = 0;
  return {
    written,
    reads: () => reads,
    read: async () => {
      reads += 1;
      return { record, mark: null };
    },
    update: async (change: (record: unknown) => ContentCopy | null) => {
      const next = change(record);
      if (next !== null) written.push(next);
      return next !== null;
    },
  };
}

describe('the template of the server for the preview (A4 FR-029)', () => {
  it('starts from the copy, asks with If-None-Match and keeps it on a 304', async () => {
    const copies = fakeCopies(usableRecord({ harness: OLD }));
    const { fetch, calls } = fakeFetch({ status: 304 });
    const holder = createHarnessHolder({ fetch, copies });

    await holder.refresh();

    expect(holder.current()).toEqual(OLD.data);
    expect(calls).toEqual([
      { input: HARNESS_PATH, headers: { Accept: 'application/json', 'If-None-Match': OLD.etag } },
    ]);
    expect(copies.written).toEqual([]);
  });

  it('asks with the cookies of the session, from the same origin', async () => {
    const credentials: (string | undefined)[] = [];
    const { fetch } = fakeFetch({ status: 304 });
    const holder = createHarnessHolder({
      fetch: (input, init) => {
        credentials.push(init.credentials);
        return fetch(input, init);
      },
      copies: fakeCopies(null),
    });

    await holder.refresh();

    expect(credentials).toEqual(['same-origin']);
  });

  it('keeps a new template, tells the listeners and adds it to the copy', async () => {
    const copies = fakeCopies(usableRecord());
    const { fetch, calls } = fakeFetch(DOWNLOAD_NEW);
    const holder = createHarnessHolder({ fetch, copies });
    let notices = 0;
    holder.subscribe(() => {
      notices += 1;
    });

    await holder.refresh();

    expect(holder.current()).toEqual(NEW.data);
    expect(notices).toBe(1);
    expect(calls[0]?.headers).not.toHaveProperty('If-None-Match');
    expect(copies.written.map(harnessOf)).toEqual([NEW]);
  });

  it('keeps the template only in memory without a usable copy', async () => {
    const copies = fakeCopies(null);
    const { fetch } = fakeFetch(DOWNLOAD_NEW);
    const holder = createHarnessHolder({ fetch, copies });

    await holder.refresh();

    expect(holder.current()).toEqual(NEW.data);
    expect(copies.written).toEqual([]);
  });

  it('does not create a copy again after it was cleared', async () => {
    const database = createFakeIndexedDb();
    const copies = createIndexedDbCopyStore({ factory: () => database.factory, limitMs: 3_000 });
    await copies.write(usableRecord() as unknown as ContentCopy, null);
    await copies.clear();
    const { fetch } = fakeFetch(DOWNLOAD_NEW);
    const holder = createHarnessHolder({ fetch, copies });

    await holder.refresh();

    expect(holder.current()).toEqual(NEW.data);
    expect((await copies.read()).record).toBeNull();
  });

  it.each<[string, Reply]>([
    ['a lost network', 'network-error'],
    ['an error', { status: 503, body: JSON.stringify(NEW.data), etag: NEW.etag }],
    ['a body that is not JSON', { status: 200, body: 'not json', etag: NEW.etag }],
    ['a template with one language', { status: 200, body: '{"rust":"a"}', etag: NEW.etag }],
    ['no ETag', { status: 200, body: JSON.stringify(NEW.data) }],
  ])('keeps what it had, and never rejects, after %s', async (_case, reply) => {
    const copies = fakeCopies(usableRecord({ harness: OLD }));
    const { fetch } = fakeFetch(reply);
    const holder = createHarnessHolder({ fetch, copies });

    await expect(holder.refresh()).resolves.toBeUndefined();

    expect(holder.current()).toEqual(OLD.data);
    expect(copies.written).toEqual([]);
  });

  it('reads the copy only once and stops telling a listener that left', async () => {
    const copies = fakeCopies(usableRecord());
    const { fetch } = fakeFetch(
      { status: 200, body: JSON.stringify(OLD.data), etag: OLD.etag },
      DOWNLOAD_NEW,
    );
    const holder = createHarnessHolder({ fetch, copies });
    let notices = 0;
    const leave = holder.subscribe(() => {
      notices += 1;
    });

    await holder.refresh();
    leave();
    await holder.refresh();

    expect(copies.reads()).toBe(1);
    expect(notices).toBe(1);
    expect(holder.current()).toEqual(NEW.data);
  });

  it('asks only once for calls made while one is in flight', async () => {
    const copies = fakeCopies(usableRecord({ harness: OLD }));
    const { fetch, calls } = fakeFetch(DOWNLOAD_NEW, { status: 304 });
    const holder = createHarnessHolder({ fetch, copies });

    await Promise.all([holder.refresh(), holder.refresh()]);

    expect(calls).toHaveLength(1);
    expect(holder.current()).toEqual(NEW.data);

    await holder.refresh();

    expect(calls).toHaveLength(2);
    expect(calls[1]?.headers['If-None-Match']).toBe(NEW.etag);
  });

  it('gives the same object until the template changes, even if the server sends it again', async () => {
    const copies = fakeCopies(usableRecord({ harness: OLD }));
    const { fetch } = fakeFetch({ status: 200, body: JSON.stringify(OLD.data), etag: OLD.etag });
    const holder = createHarnessHolder({ fetch, copies });
    let notices = 0;
    holder.subscribe(() => {
      notices += 1;
    });
    expect(holder.current()).toBeNull();

    await holder.refresh();
    const first = holder.current();
    await holder.refresh();

    expect(holder.current()).toBe(first);
    expect(notices).toBe(1);
  });

  it('works with its functions taken off the object, as useSyncExternalStore calls them', async () => {
    const { fetch } = fakeFetch(DOWNLOAD_NEW);
    const { current, refresh, subscribe } = createHarnessHolder({
      fetch,
      copies: fakeCopies(null),
    });
    let notices = 0;
    subscribe(() => {
      notices += 1;
    });

    await refresh();

    expect(current()).toEqual(NEW.data);
    expect(notices).toBe(1);
  });
});
