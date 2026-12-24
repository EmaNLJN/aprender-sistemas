import { describe, expect, it } from 'vitest';
import masterStorage from '../../../../../qa/fixtures/progress-master-2a278ad-storage.json';
import importCases from '../../../../../qa/fixtures/shared/import-cases.json';
import { createMemoryStorage, keysWithPrefix } from './account-space';
import {
  archiveV1,
  exportImportBody,
  markAsImported,
  readV1Candidate,
  storageImportBody,
  summarizeLab,
  type V1Keys,
  type V1Parsers,
  type V1Section,
} from './v1-import';

const KEYS: V1Keys = {
  route: 'taller-learning-v1',
  lab: 'taller-laboratorio-v1',
  campaign: 'taller-campaign-v1',
  systems: 'taller-systems-v1',
};

interface ImportCase {
  id: string;
  source: 'storage' | 'export';
  raw: string;
  normalized: Record<V1Section, unknown>;
}

const cases = importCases.cases as ImportCase[];

function parsersOf(item: ImportCase): V1Parsers {
  return {
    route: () => item.normalized.route,
    lab: () => item.normalized.lab,
    campaign: () => item.normalized.campaign,
    systems: () => item.normalized.systems,
  };
}

const TICKET = {
  importId: '6f1c2b9e-4a7d-4c1e-9b2f-0a1b2c3d4e5f',
  epoch: 1,
  confirm: false,
};

function storageWith(entries: Record<string, string>) {
  const storage = createMemoryStorage();
  for (const [key, value] of Object.entries(entries)) storage.setItem(key, value);
  return storage;
}

describe('readV1Candidate', () => {
  it('offers the frozen master progress with its summary and writes nothing', () => {
    const master = masterStorage as Record<string, string>;
    const storage = storageWith(master);
    const candidate = readV1Candidate(storage, KEYS, 41);
    expect(candidate?.summary).toEqual(summarizeLab(JSON.parse(master['taller-laboratorio-v1'])));
    expect(candidate?.summary.solvedCount).toBeGreaterThan(0);
    expect(keysWithPrefix(storage, '').sort()).toEqual(Object.keys(master).sort());
  });

  it('does not offer the blank route that F8 leaves after «Borrar todo»', () => {
    const blank = {
      version: 1,
      language: 'rust',
      completed: [],
      milestones: [],
      favorites: [],
      quizAnswers: {},
      notes: { rust: { learned: '', next: '' }, go: { learned: '', next: '' } },
      minutes: 25,
    };
    expect(
      readV1Candidate(storageWith({ 'taller-learning-v1': JSON.stringify(blank) }), KEYS, 41),
    ).toBeNull();
  });

  it('does not offer an unreadable copy, and leaves it where it is', () => {
    const storage = storageWith({ 'taller-laboratorio-v1': '{roto' });
    expect(readV1Candidate(storage, KEYS, 41)).toBeNull();
    expect(storage.getItem('taller-laboratorio-v1')).toBe('{roto');
  });

  it('counts the solved records and dates the newest result', () => {
    const lab = {
      version: 1,
      records: {
        a: { solvedAt: 5, result: { time: Date.UTC(2026, 0, 2) } },
        b: { result: { time: Date.UTC(2026, 0, 1) } },
      },
    };
    expect(summarizeLab(lab)).toEqual({
      solvedCount: 1,
      lastResultAt: '2026-01-02T00:00:00.000Z',
    });
  });

  it('ignores a result time that is not a date instead of throwing', () => {
    const lab = { version: 1, records: { a: { solvedAt: 5, result: { time: 1e20 } } } };
    expect(summarizeLab(lab)).toEqual({ solvedCount: 1, lastResultAt: null });
  });
});

describe('the import bodies (http-d1b.md §3)', () => {
  it.each(cases.filter((item) => item.source === 'storage'))(
    '$id: the raw and the sections of the storage',
    (item) => {
      const storage = storageWith(JSON.parse(item.raw) as Record<string, string>);
      const candidate = readV1Candidate(storage, KEYS, 41);
      expect(candidate).not.toBeNull();
      const body = storageImportBody(candidate!, KEYS, parsersOf(item), TICKET);
      expect(body).toEqual({
        format: 2,
        ...TICKET,
        source: 'storage',
        raw: item.raw,
        normalized: item.normalized,
      });
    },
  );

  it.each(cases.filter((item) => item.source === 'export'))(
    '$id: the raw and the sections of the file',
    (item) => {
      const body = exportImportBody(item.raw, parsersOf(item), TICKET);
      expect(body).toEqual({
        format: 2,
        ...TICKET,
        source: 'export',
        raw: item.raw,
        normalized: item.normalized,
      });
    },
  );

  it('sends every normalized text well formed, and the raw as it was stored (D1b R26)', () => {
    const route = {
      version: 1,
      completed: ['rust-1-1'],
      notes: { rust: { learned: 'a\uD800', next: '' } },
    };
    const storage = storageWith({
      'taller-learning-v1': JSON.stringify(route),
    });
    const parsers = {
      route: (raw: unknown) => raw,
      lab: () => null,
      campaign: () => null,
      systems: () => null,
    };
    const body = storageImportBody(readV1Candidate(storage, KEYS, 41)!, KEYS, parsers, TICKET);
    expect(body.raw).toBe(JSON.stringify({ 'taller-learning-v1': JSON.stringify(route) }));
    expect(body.normalized.route).toEqual({
      ...route,
      notes: { rust: { learned: 'a\uFFFD', next: '' } },
    });
  });
});

describe('archiveV1 (FR-072)', () => {
  it('moves the v1 keys and their backups to the account archive', () => {
    const storage = storageWith({
      'taller-learning-v1': '{"version":1}',
      'taller-learning-v1:respaldo': 'old',
      'taller-systems-v1': '{"version":1}',
      'taller-v2:41:cola': 'q',
    });
    const texts = { route: '{"version":1}', systems: '{"version":1}' };
    const sent = { texts, summary: summarizeLab(null) };
    const entry = { importId: TICKET.importId, importedAt: '2026-10-28T12:00:00.000Z' };
    expect(archiveV1(storage, KEYS, 41, entry, sent)).toBe(true);
    expect(keysWithPrefix(storage, '')).toEqual([
      'taller-v2:41:cola',
      'taller-v1-importado:41',
      'taller-v1-importado-marca',
    ]);
    expect(JSON.parse(storage.getItem('taller-v1-importado:41')!)).toEqual({
      format: 1,
      imports: [
        {
          importId: TICKET.importId,
          importedAt: '2026-10-28T12:00:00.000Z',
          entries: {
            'taller-learning-v1': '{"version":1}',
            'taller-learning-v1:respaldo': 'old',
            'taller-systems-v1': '{"version":1}',
          },
        },
      ],
    });
  });

  it('writes no archive on a shared computer, and removes what was imported', () => {
    const storage = storageWith({
      'taller-learning-v1': '{"version":1}',
      'taller-v2-compartida:41': '1',
    });
    const sent = { texts: { route: '{"version":1}' }, summary: summarizeLab(null) };
    const entry = { importId: TICKET.importId, importedAt: '2026-10-28T12:00:00.000Z' };

    expect(archiveV1(storage, KEYS, 41, entry, sent)).toBe(true);

    expect(keysWithPrefix(storage, '')).toEqual([
      'taller-v2-compartida:41',
      'taller-v1-importado-marca',
    ]);
  });

  it('archives what was sent and leaves what another tab wrote afterwards', () => {
    const storage = storageWith({
      'taller-learning-v1': '{"version":1,"completed":["rust-1-1"]}',
      'taller-laboratorio-v1': '{"version":1,"records":{"a":{}}}',
    });
    const sent = readV1Candidate(storage, KEYS, 41)!;
    const later = '{"version":1,"completed":["rust-1-1","rust-1-2"]}';
    storage.setItem('taller-learning-v1', later);
    const entry = { importId: TICKET.importId, importedAt: '2026-10-28T12:00:00.000Z' };
    expect(archiveV1(storage, KEYS, 41, entry, sent)).toBe(true);
    expect(storage.getItem('taller-learning-v1')).toBe(later);
    expect(storage.getItem('taller-laboratorio-v1')).toBeNull();
    expect(JSON.parse(storage.getItem('taller-v1-importado:41')!).imports[0].entries).toEqual({
      'taller-learning-v1': '{"version":1,"completed":["rust-1-1"]}',
      'taller-laboratorio-v1': '{"version":1,"records":{"a":{}}}',
    });
  });

  it.each(['{roto', '{"format":2,"imports":[]}'])(
    'keeps the v1 keys rather than overwrite an archive it cannot read (%s)',
    (previous) => {
      const storage = storageWith({
        'taller-learning-v1': '{"version":1}',
        'taller-v1-importado:41': previous,
      });
      const entry = { importId: TICKET.importId, importedAt: '2026-10-28T12:00:00.000Z' };
      const sent = { texts: { route: '{"version":1}' }, summary: summarizeLab(null) };
      expect(archiveV1(storage, KEYS, 41, entry, sent)).toBe(false);
      expect(storage.getItem('taller-v1-importado:41')).toBe(previous);
      expect(storage.getItem('taller-learning-v1')).toBe('{"version":1}');
    },
  );
});

// The mark names the account, not the text: a tab opened before D1c keeps saving the whole progress
// of that account into the v1 keys, with any change on top (SC-004, US3).
describe('the v1 of a browser where an account already imported', () => {
  const ROUTE = '{"version":1,"completed":["rust-1-1"]}';
  const LATER = '{"version":1,"completed":["rust-1-1","rust-1-2"]}';
  const LAB = '{"version":1,"records":{"a":{}}}';
  const MARK = 'taller-v1-importado-marca';
  const entry = { importId: TICKET.importId, importedAt: '2026-10-28T12:00:00.000Z' };
  const sent = { texts: { route: ROUTE }, summary: summarizeLab(null) };

  function storageThatRefuses(refused: string, entries: Record<string, string>) {
    const storage = storageWith(entries);
    const write = storage.setItem;
    storage.setItem = (key, value) => {
      if (key === refused) throw new Error('QuotaExceededError');
      write(key, value);
    };
    return storage;
  }

  // No new key, and no text longer than the one it replaces.
  function fullStorageForTheArchive(entries: Record<string, string>) {
    const storage = storageWith(entries);
    const write = storage.setItem;
    let full = false;
    storage.setItem = (key, value) => {
      const current = storage.getItem(key);
      if (full && (current === null || value.length > current.length))
        throw new Error('QuotaExceededError');
      write(key, value);
      if (key === 'taller-v1-importado-marca') full = true;
    };
    const free = (): void => {
      storage.setItem = write;
    };
    return { storage, free };
  }

  function expectOnlyForTheImporter(storage: ReturnType<typeof storageWith>) {
    expect(readV1Candidate(storage, KEYS, 7)).toBeNull();
    expect(readV1Candidate(storage, KEYS, 41)).not.toBeNull();
  }

  it('is not offered to another when an old tab writes it again after the archive', () => {
    const storage = storageWith({ 'taller-learning-v1': ROUTE });
    expect(archiveV1(storage, KEYS, 41, entry, sent)).toBe(true);
    storage.setItem('taller-learning-v1', LATER);
    expectOnlyForTheImporter(storage);
  });

  it('is not offered to another when it changed while the import travelled', () => {
    const storage = storageWith({ 'taller-learning-v1': LATER, 'taller-laboratorio-v1': LAB });
    const both = { texts: { route: ROUTE, lab: LAB }, summary: summarizeLab(null) };
    expect(archiveV1(storage, KEYS, 41, entry, both)).toBe(true);
    expect(readV1Candidate(storage, KEYS, 41)?.texts).toEqual({ route: LATER });
    expectOnlyForTheImporter(storage);
  });

  it('is not offered to another when the archive could not be written, however it changes', () => {
    const storage = storageThatRefuses('taller-v1-importado:41', { 'taller-learning-v1': ROUTE });
    expect(archiveV1(storage, KEYS, 41, entry, sent)).toBe(false);
    expect(storage.getItem('taller-learning-v1')).toBe(ROUTE);
    storage.setItem('taller-learning-v1', LATER);
    expectOnlyForTheImporter(storage);
  });

  it('is not offered again to the importer when only the archive did not fit', () => {
    const { storage, free } = fullStorageForTheArchive({ 'taller-learning-v1': ROUTE });
    markAsImported(storage, 41, entry.importId);

    expect(archiveV1(storage, KEYS, 41, entry, sent)).toBe(false);

    expect(readV1Candidate(storage, KEYS, 41)).toBeNull();
    expect(readV1Candidate(storage, KEYS, 7)).toBeNull();
    free();
    storage.setItem('taller-learning-v1', LATER);
    expectOnlyForTheImporter(storage);
  });

  it('keeps the list of sends in the mark when the archive took the texts', () => {
    const storage = storageWith({ 'taller-learning-v1': ROUTE });
    markAsImported(storage, 41, 'import-a');

    archiveV1(storage, KEYS, 41, { ...entry, importId: 'import-a' }, sent);

    expect(storage.getItem(MARK)).toBe('{"userId":41,"imports":["import-a"]}');
  });

  it('leaves the mark of another account when the archive did not fit', () => {
    const storage = storageThatRefuses('taller-v1-importado:41', { 'taller-learning-v1': ROUTE });
    markAsImported(storage, 7, 'import-b');

    archiveV1(storage, KEYS, 41, entry, sent);

    expect(storage.getItem(MARK)).toBe('{"userId":7,"imports":["import-b"]}');
  });

  it('keeps the first account: another one cannot take the v1 over', () => {
    const storage = storageWith({ 'taller-learning-v1': ROUTE });
    markAsImported(storage, 41, 'import-a');
    markAsImported(storage, 7, 'import-b');
    storage.setItem('taller-learning-v1', LATER);
    expectOnlyForTheImporter(storage);
  });

  it('lists an import once, however often it is marked', () => {
    const storage = storageWith({});
    markAsImported(storage, 41, 'import-a');
    markAsImported(storage, 41, 'import-a');
    expect(storage.getItem(MARK)).toBe('{"userId":41,"imports":["import-a"]}');
  });

  // A full storage still takes a text no longer than the one it replaces.
  function fullStorageWithMark(accepts: (value: string, current: string) => boolean) {
    const storage = storageWith({});
    markAsImported(storage, 41, 'import-a');
    const write = storage.setItem;
    storage.setItem = (key, value) => {
      if (!accepts(value, storage.getItem(key) ?? '')) throw new Error('QuotaExceededError');
      write(key, value);
    };
    return storage;
  }

  it('makes the mark permanent when one more import does not fit in it', () => {
    const storage = fullStorageWithMark((value, current) => value.length <= current.length);
    markAsImported(storage, 41, 'import-b');
    expect(storage.getItem(MARK)).toBe('{"userId":41}');
  });

  it('keeps the mark that was there when not even the permanent one fits', () => {
    const storage = fullStorageWithMark(() => false);
    markAsImported(storage, 41, 'import-b');
    expect(storage.getItem(MARK)).toBe('{"userId":41,"imports":["import-a"]}');
  });

  it('honours a mark saved with the hash of the text, from an earlier version', () => {
    const storage = storageWith({
      'taller-learning-v1': ROUTE,
      [MARK]: '{"userId":41,"sha256":"0000"}',
    });
    expectOnlyForTheImporter(storage);
  });

  it('goes on when the storage takes not even the mark', () => {
    const storage = storageThatRefuses(MARK, { 'taller-learning-v1': ROUTE });
    expect(archiveV1(storage, KEYS, 41, entry, sent)).toBe(true);
    expect(storage.getItem('taller-learning-v1')).toBeNull();
  });
});
