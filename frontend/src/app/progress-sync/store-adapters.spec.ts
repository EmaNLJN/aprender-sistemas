import { describe, expect, it } from 'vitest';
import { blankSnapshot } from '../../features/progress-sync';
import type { StorageLike } from '../../shared/lib/versioned-storage';
import { areaStore, progressStores, type OpenableArea } from './store-adapters';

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

function area(open: boolean, applied: unknown[] = []): OpenableArea<{ version: 1; n: number }> {
  return {
    key: 'k',
    readOpen: () => {
      if (!open) throw new Error('closed');
      return { version: 1, n: 7 };
    },
    applyOpen: (state) => applied.push(state),
    subscribe: () => () => undefined,
  };
}

const blank = () => ({ version: 1 as const, n: 0 });

describe('areaStore', () => {
  it('reads the space before the store opens, and the store after', () => {
    const space = mapStorage({ k: '{"version":1,"n":3}' });
    expect(areaStore(area(false), space, blank).read()).toEqual({ version: 1, n: 3 });
    expect(areaStore(area(true), space, blank).read()).toEqual({ version: 1, n: 7 });
  });

  it.each([
    ['without its fields', '{"version":1}'],
    ['with fields of another shape', '{"version":1,"list":{},"notes":{"rust":4},"text":null}'],
  ])('completes a record %s from the blank one, so the engine can compare it', (_, text) => {
    const complete = { version: 1, list: [] as string[], notes: { rust: { next: '' } }, text: '' };
    const store = areaStore(
      { ...area(false), applyOpen: () => undefined } as unknown as OpenableArea<typeof complete>,
      mapStorage({ k: text }),
      () => complete,
    );
    expect(store.read()).toEqual(complete);
  });

  it('keeps what the record adds to the blank one', () => {
    const blankRecords = () => ({ version: 1, records: {} as Record<string, unknown> });
    const store = areaStore(
      area(false) as unknown as OpenableArea<ReturnType<typeof blankRecords>>,
      mapStorage({ k: '{"version":1,"records":{"rust-01":{"hints":1}},"extra":true}' }),
      blankRecords,
    );
    expect(store.read()).toEqual({
      version: 1,
      records: { 'rust-01': { hints: 1 } },
      extra: true,
    });
  });

  it('writes the space only when the projection changes it, and never a blank on an empty key', () => {
    const space = mapStorage();
    const store = areaStore(area(false), space, blank);
    store.apply(blank());
    expect(space.items.size).toBe(0);
    store.apply({ version: 1, n: 4 });
    expect(space.items.get('k')).toBe('{"version":1,"n":4}');
  });

  // The store would have backed it up when opening, but the projection gets there first (ADR 0003).
  it('keeps a copy of a text it cannot read before writing over it', () => {
    const space = mapStorage({ k: '{roto' });
    areaStore(area(false), space, blank).apply({ version: 1, n: 4 });
    expect(space.items.get('k:respaldo')).toBe('{roto');
    expect(space.items.get('k')).toBe('{"version":1,"n":4}');
  });

  it('leaves a text it cannot read where it is when there is no room for the copy', () => {
    const space = mapStorage({ k: '{roto' });
    const write = space.setItem;
    space.setItem = (key, value) => {
      if (key !== 'k') throw new Error('QuotaExceededError');
      write(key, value);
    };
    areaStore(area(false), space, blank).apply({ version: 1, n: 4 });
    expect(space.items.get('k')).toBe('{roto');
  });

  it('goes through the open store, never through its key (FR-061)', () => {
    const applied: unknown[] = [];
    const space = mapStorage();
    areaStore(area(true, applied), space, blank).apply({ version: 1, n: 5 });
    expect(applied).toEqual([{ version: 1, n: 5 }]);
    expect(space.items.size).toBe(0);
  });
});

describe('progressStores', () => {
  it('reads each area from its own v1 key of the account space before the views open', () => {
    const space = mapStorage({
      'taller-learning-v1': '{"version":1,"minutes":40}',
      'taller-laboratorio-v1': '{"version":1,"records":{"rust-01":{}}}',
      'taller-campaign-v1': '{"version":1,"seals":{"rust-01":{}}}',
      'taller-systems-v1': '{"version":1,"records":{"go:ws-cache":{}}}',
    });
    const stores = progressStores(space, blankSnapshot);
    expect(stores.route.read()).toEqual({ ...blankSnapshot().route, minutes: 40 });
    expect(stores.lab.read()).toEqual({ ...blankSnapshot().lab, records: { 'rust-01': {} } });
    expect(stores.campaign.read()).toEqual({
      ...blankSnapshot().campaign,
      seals: { 'rust-01': {} },
    });
    expect(stores.systems.read()).toEqual({ version: 1, records: { 'go:ws-cache': {} } });
  });
});
