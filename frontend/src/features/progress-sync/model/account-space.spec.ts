import { describe, expect, it } from 'vitest';
import {
  createMemoryStorage,
  createSpaceStorage,
  createTabStorage,
  keysWithPrefix,
  mergeSpace,
  sweepSpaces,
} from './account-space';

const NOW = Date.UTC(2026, 9, 28, 12);
const DAY = 86_400_000;

function queueText(pending: number, touchedAt: number): string {
  const operations = Array.from({ length: pending }, (_, index) => ({
    id: `op-${index}`,
  }));
  return JSON.stringify({
    format: 1,
    touchedAt: new Date(touchedAt).toISOString(),
    operations,
  });
}

describe('the account space', () => {
  it('keeps every key of the account under taller-v2:<id>: (FR-067)', () => {
    const backing = createMemoryStorage();
    const space = createSpaceStorage(41, backing);
    space.setItem('taller-learning-v1', '{}');
    space.setItem('cola', '[]');
    expect(keysWithPrefix(backing, '')).toEqual([
      'taller-v2:41:taller-learning-v1',
      'taller-v2:41:cola',
    ]);
    expect(space.getItem('taller-learning-v1')).toBe('{}');
  });

  it('clears only its own account and can move to another backing in place', () => {
    const backing = createMemoryStorage();
    backing.setItem('taller-v2:7:cola', 'x');
    backing.setItem('taller-learning-v1', 'v1');
    const space = createSpaceStorage(41, backing);
    space.setItem('copia', 'y');
    space.clear();
    expect(keysWithPrefix(backing, '')).toEqual(['taller-v2:7:cola', 'taller-learning-v1']);
    const memory = createMemoryStorage();
    space.switchBacking(memory);
    space.setItem('cola', 'z');
    expect(memory.getItem('taller-v2:41:cola')).toBe('z');
    expect(backing.getItem('taller-v2:41:cola')).toBeNull();
  });
});

describe('clearing a space that moved', () => {
  it('cleans every backing it used, so nothing of the account stays in the browser (FR-068)', () => {
    const backing = createMemoryStorage();
    const space = createSpaceStorage(41, backing);
    space.setItem('cola', 'left in the browser');
    const memory = createMemoryStorage();
    space.switchBacking(memory);
    space.setItem('cola', 'in memory');
    space.clear();
    expect(keysWithPrefix(backing, '')).toEqual([]);
    expect(keysWithPrefix(memory, '')).toEqual([]);
  });
});

describe('sweepSpaces (FR-069)', () => {
  function storageWith(entries: Record<string, string>) {
    const storage = createMemoryStorage();
    for (const [key, value] of Object.entries(entries)) storage.setItem(key, value);
    return storage;
  }

  it('removes the synced spaces of other accounts and never the current one', () => {
    const storage = storageWith({
      'taller-v2:7:taller-learning-v1': '{}',
      'taller-v2:7:cola': queueText(0, NOW),
      'taller-v2:41:cola': queueText(0, NOW),
      'taller-v2-compartida:7': '1',
      'taller-v1-importado:7': '{}',
      'taller-v1-importado:41': '{}',
      'taller-v1-importado-marca': '{"userId":7}',
      'taller-learning-v1': '{}',
    });
    expect(sweepSpaces(storage, 41, NOW)).toEqual([7]);
    expect(keysWithPrefix(storage, '')).toEqual([
      'taller-v2:41:cola',
      'taller-v2-compartida:7',
      'taller-v1-importado:41',
      'taller-v1-importado-marca',
      'taller-learning-v1',
    ]);
  });

  it('keeps a space with something unsent until it is 30 days old', () => {
    const storage = storageWith({
      'taller-v2:7:cola': queueText(2, NOW - 29 * DAY),
      'taller-v2:8:cola': queueText(2, NOW - 31 * DAY),
      'taller-v2:9:copia-epoca': '{}',
    });
    expect(sweepSpaces(storage, 41, NOW)).toEqual([8]);
  });

  it('expires a space that only holds the copy of an older epoch, by its createdAt', () => {
    const epochCopy = (createdAt: number) =>
      JSON.stringify({ format: 1, epoch: 1, createdAt: new Date(createdAt).toISOString() });
    const storage = storageWith({
      'taller-v2:7:copia-epoca': epochCopy(NOW - 29 * DAY),
      'taller-v2:8:copia-epoca': epochCopy(NOW - 31 * DAY),
      'taller-v2:9:copia-epoca': '{roto',
    });
    expect(sweepSpaces(storage, 41, NOW)).toEqual([8]);
  });

  it('keeps a space whose queue it cannot read', () => {
    const storage = storageWith({ 'taller-v2:7:cola': '{roto' });
    expect(sweepSpaces(storage, 41, NOW)).toEqual([]);
  });
});

describe('the storage of the tab', () => {
  it('keeps what it takes in the tab, where the next document finds it', () => {
    const session = createMemoryStorage();
    createTabStorage(session).setItem('k', 'v');
    expect(createTabStorage(session).getItem('k')).toBe('v');
  });

  it('keeps in the document what the tab cannot take', () => {
    const session = createMemoryStorage();
    const full = {
      ...session,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    const tab = createTabStorage(full);
    tab.setItem('k', 'v');
    expect([tab.getItem('k'), keysWithPrefix(tab, '')]).toEqual(['v', ['k']]);
    tab.removeItem('k');
    expect([tab.getItem('k'), tab.length]).toEqual([null, 0]);
  });

  it('is a plain memory without a storage of the tab', () => {
    const tab = createTabStorage(null);
    tab.setItem('k', 'v');
    expect(tab.getItem('k')).toBe('v');
  });

  it('is cleared with the space even when the space is elsewhere', () => {
    const local = createMemoryStorage();
    const tab = createMemoryStorage();
    tab.setItem('taller-v2:41:cola', 'x');
    createSpaceStorage(41, local, tab).clear();
    expect(tab.length).toBe(0);
  });
});

describe('switchBacking', () => {
  it('takes every key of the space to the new place, and leaves it where it was', () => {
    const backing = createMemoryStorage();
    const next = createMemoryStorage();
    next.setItem('taller-v2:41:copia-epoca', 'of another time');
    backing.setItem('taller-v2:7:cola', 'x');
    const space = createSpaceStorage(41, backing);
    space.setItem('taller-learning-v1', 'route');
    space.setItem('cola', 'queue');

    space.switchBacking(next);

    expect(keysWithPrefix(next, '')).toEqual([
      'taller-v2:41:taller-learning-v1',
      'taller-v2:41:cola',
    ]);
    expect(backing.getItem('taller-v2:41:cola')).toBe('queue');
  });
});

interface Queued {
  id: string;
  minute: number;
  field?: 'learned' | 'next';
}

const at = (minute: number) => new Date(NOW + minute * 60_000).toISOString();

function queueOf(...operations: Queued[]): string {
  return JSON.stringify({
    format: 1,
    touchedAt: at(Math.max(...operations.map((operation) => operation.minute))),
    operations: operations.map(({ id, minute, field = 'learned' }) => ({
      id,
      at: at(minute),
      type: 'route.note',
      language: 'rust',
      field,
      body: id,
    })),
  });
}

const copyOf = (epoch: number, revision: number) => JSON.stringify({ format: 1, epoch, revision });

function storageWith(entries: Record<string, string>) {
  const storage = createMemoryStorage();
  for (const [key, value] of Object.entries(entries)) storage.setItem(`taller-v2:41:${key}`, value);
  return storage;
}

const queuedIds = (storage: ReturnType<typeof createMemoryStorage>, key = 'cola') =>
  (
    JSON.parse(storage.getItem(`taller-v2:41:${key}`) ?? '{"operations":[]}').operations as {
      id: string;
    }[]
  ).map((operation) => operation.id);

describe('mergeSpace', () => {
  it('keeps the epoch and the time each queued change was made in, from both sides', () => {
    const withTimes = (text: string, times: object) =>
      JSON.stringify({ ...(JSON.parse(text) as object), ...times });
    const tab = storageWith({
      cola: withTimes(queueOf({ id: 'in-the-tab', minute: 5 }), {
        epochs: { 'in-the-tab': 2 },
        typed: { 'in-the-tab': 500 },
      }),
    });
    const browser = storageWith({
      cola: withTimes(queueOf({ id: 'in-the-browser', minute: 3, field: 'next' }), {
        epochs: { 'in-the-browser': 1 },
        typed: { 'in-the-browser': 300 },
      }),
    });

    mergeSpace(tab, browser, 41);

    expect(JSON.parse(browser.getItem('taller-v2:41:cola') ?? '{}')).toMatchObject({
      epochs: { 'in-the-tab': 2, 'in-the-browser': 1 },
      typed: { 'in-the-tab': 500, 'in-the-browser': 300 },
    });
  });

  it('joins the queues field by field, keeping the newer of each one', () => {
    const tab = storageWith({
      cola: queueOf(
        { id: 'old-on-both', minute: 1, field: 'next' },
        { id: 'newer-in-the-tab', minute: 5 },
      ),
    });
    const browser = storageWith({
      cola: queueOf(
        { id: 'old-on-both', minute: 1, field: 'next' },
        { id: 'older-in-the-browser', minute: 3 },
      ),
    });

    expect(mergeSpace(tab, browser, 41)).toBe(true);

    expect(queuedIds(browser)).toEqual(['old-on-both', 'newer-in-the-tab']);
    expect(tab.length).toBe(0);
  });

  it('keeps a change that travels behind another one of its field', () => {
    const tab = storageWith({
      cola: queueOf({ id: 'first', minute: 1 }, { id: 'then', minute: 2 }),
    });
    const browser = storageWith({ cola: queueOf({ id: 'first', minute: 1 }) });

    mergeSpace(tab, browser, 41);

    expect(queuedIds(browser)).toEqual(['first', 'then']);
  });

  it('takes the copy and the stores of the side that knows more', () => {
    const tab = storageWith({ copia: copyOf(1, 4), 'taller-learning-v1': 'of the tab' });
    const behind = storageWith({ copia: copyOf(1, 3), 'taller-learning-v1': 'of the browser' });
    const ahead = storageWith({ copia: copyOf(1, 9), 'taller-learning-v1': 'of the browser' });

    mergeSpace(tab, behind, 41, 'keep');
    mergeSpace(tab, ahead, 41, 'keep');

    expect(behind.getItem('taller-v2:41:taller-learning-v1')).toBe('of the tab');
    expect(ahead.getItem('taller-v2:41:taller-learning-v1')).toBe('of the browser');
    expect(ahead.getItem('taller-v2:41:copia')).toBe(copyOf(1, 9));
  });

  it('sets aside what was queued before a reset the other side already knows', () => {
    const tab = storageWith({ copia: copyOf(1, 4), cola: queueOf({ id: 'before', minute: 1 }) });
    const browser = storageWith({ copia: copyOf(2, 1) });

    mergeSpace(tab, browser, 41);

    expect(queuedIds(browser)).toEqual([]);
    expect(queuedIds(browser, 'copia-epoca')).toEqual(['before']);
  });

  it('leaves the source as it was when the target takes nothing', () => {
    const tab = storageWith({ cola: queueOf({ id: 'kept', minute: 1 }) });
    const full = {
      ...createMemoryStorage(),
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };

    expect(mergeSpace(tab, full, 41)).toBe(false);
    expect(queuedIds(tab)).toEqual(['kept']);
  });
});

describe('the archive of the imported v1', () => {
  it('goes away with the space of its account, wherever it was written', () => {
    const tab = createMemoryStorage();
    const local = createMemoryStorage();
    local.setItem('taller-v1-importado:41', '{}');
    local.setItem('taller-v1-importado:7', '{}');

    createSpaceStorage(41, tab, local).clear();

    expect(keysWithPrefix(local, '')).toEqual(['taller-v1-importado:7']);
  });
});

function queueWith(...operations: Record<string, unknown>[]): string {
  return JSON.stringify({
    format: 1,
    touchedAt: at(9),
    operations: operations.map((operation, index) => ({ at: at(index), ...operation })),
  });
}

const prediction = (id: string, correct: boolean, minute: number) => ({
  id,
  at: at(minute),
  type: 'exercise.prediction',
  exerciseId: 'rust-01',
  answer: 0,
  correct,
  contentVersion: 'v',
});

describe('mergeSpace and what only accumulates', () => {
  it.each([
    ['a right prediction', prediction('older', true, 1), prediction('newer', false, 5)],
    [
      'a passed checkpoint',
      { id: 'older', at: at(1), type: 'checkpoint.answer', worldId: 'w', answer: 0, passed: true },
      { id: 'newer', at: at(5), type: 'checkpoint.answer', worldId: 'w', answer: 1, passed: false },
    ],
    [
      'the help of the solution',
      { id: 'older', at: at(1), type: 'exercise.assist', exerciseId: 'rust-01', assisted: true },
      {
        id: 'newer',
        at: at(5),
        type: 'exercise.assist',
        exerciseId: 'rust-01',
        solutionSeen: true,
      },
    ],
    [
      'the hints revealed',
      { id: 'older', at: at(1), type: 'exercise.hints', exerciseId: 'rust-01', revealed: 3 },
      { id: 'newer', at: at(5), type: 'exercise.hints', exerciseId: 'rust-01', revealed: 1 },
    ],
  ])('keeps %s that a newer change of its field does not carry', (_name, older, newer) => {
    const tab = storageWith({ cola: queueWith(newer) });
    const browser = storageWith({ cola: queueWith(older) });

    mergeSpace(tab, browser, 41);

    expect(queuedIds(browser)).toEqual(['older', 'newer']);
  });

  it('drops the older one when the newer says all it said', () => {
    const tab = storageWith({ cola: queueWith(prediction('newer', true, 5)) });
    const browser = storageWith({ cola: queueWith(prediction('older', true, 1)) });

    mergeSpace(tab, browser, 41);

    expect(queuedIds(browser)).toEqual(['newer']);
  });
});

describe('mergeSpace and another tab writing at the same time', () => {
  // The other tab writes the queue it had read, over what the merge has just written.
  function overwrittenBy(entries: Record<string, string>, times: number) {
    const storage = storageWith(entries);
    let left = times;
    const write = storage.setItem;
    storage.setItem = (key, value) => {
      write(key, value);
      if (key.endsWith(':cola') && left > 0) {
        left -= 1;
        write(key, queueOf({ id: 'of-the-other-tab', minute: 2, field: 'next' }));
      }
    };
    return storage;
  }

  it('writes once more what the other one wrote over', () => {
    const tab = storageWith({ cola: queueOf({ id: 'mine', minute: 1 }) });
    const browser = overwrittenBy({}, 1);

    expect(mergeSpace(tab, browser, 41)).toBe(true);

    expect(queuedIds(browser)).toEqual(['mine', 'of-the-other-tab']);
    expect(tab.length).toBe(0);
  });

  it('leaves in the source what never stays in the target', () => {
    const tab = storageWith({ cola: queueOf({ id: 'mine', minute: 1 }) });
    const browser = overwrittenBy({}, 2);

    expect(mergeSpace(tab, browser, 41)).toBe(false);

    expect(queuedIds(tab)).toEqual(['mine']);
  });

  it('takes from the source only what arrived', () => {
    const tab = storageWith({
      cola: queueOf({ id: 'mine', minute: 1 }),
      'copia-epoca': queueWith({ ...prediction('set-aside', true, 1) }),
    });
    const browser = overwrittenBy({}, 2);

    mergeSpace(tab, browser, 41);

    expect(queuedIds(tab)).toEqual(['mine']);
    expect(queuedIds(tab, 'copia-epoca')).toEqual([]);
    expect(queuedIds(browser, 'copia-epoca')).toEqual(['set-aside']);
  });

  it('joins what both sides had set aside', () => {
    const tab = storageWith({ 'copia-epoca': queueWith(prediction('of-the-tab', true, 1)) });
    const before = { ...prediction('of-before', true, 0), exerciseId: 'rust-02' };
    const browser = storageWith({ 'copia-epoca': queueWith(before) });

    mergeSpace(tab, browser, 41);

    expect(queuedIds(browser, 'copia-epoca')).toContain('of-the-tab');
    expect(queuedIds(browser, 'copia-epoca')).toContain('of-before');
  });

  it.each(['null', '{roto', '{"format":2}'])(
    'leaves a queue it does not understand where it is, and merges the rest (%s)',
    (text) => {
      const tab = storageWith({ cola: text, 'taller-learning-v1': 'of the tab' });
      const browser = storageWith({});

      expect(mergeSpace(tab, browser, 41)).toBe(true);

      expect(tab.getItem('taller-v2:41:cola')).toBe(text);
      expect(browser.getItem('taller-v2:41:taller-learning-v1')).toBe('of the tab');
    },
  );

  it.each(['null', '{roto'])('does not write over one in the target (%s)', (text) => {
    const tab = storageWith({ cola: queueOf({ id: 'mine', minute: 1 }) });
    const browser = storageWith({ cola: text });

    expect(mergeSpace(tab, browser, 41)).toBe(false);

    expect(browser.getItem('taller-v2:41:cola')).toBe(text);
    expect(queuedIds(tab)).toEqual(['mine']);
  });
});

describe('sweepSpaces with what it cannot understand', () => {
  it.each(['null', '{roto', '7'])('keeps a queue that says %s and goes on', (text) => {
    const storage = createMemoryStorage();
    storage.setItem('taller-v2:7:cola', text);
    storage.setItem('taller-v2:8:taller-learning-v1', '{}');

    expect(sweepSpaces(storage, 41, NOW)).toEqual([8]);
    expect(storage.getItem('taller-v2:7:cola')).toBe(text);
  });

  it('goes on with the other spaces when one cannot be removed', () => {
    const storage = createMemoryStorage();
    storage.setItem('taller-v2:7:taller-learning-v1', '{}');
    storage.setItem('taller-v2:8:taller-learning-v1', '{}');
    const remove = storage.removeItem;
    storage.removeItem = (key) => {
      if (key.startsWith('taller-v2:7:')) throw new Error('SecurityError');
      remove(key);
    };

    expect(sweepSpaces(storage, 41, NOW)).toEqual([8]);
  });
});
