import { isPlainObject } from '../../../shared/lib/is-plain-object';
import { sha256Hex } from '../../../shared/lib/sha256-hex';
import { backupKeysFor, type StorageLike } from '../../../shared/lib/versioned-storage';
import { wellFormed, wellFormedDeep } from '../../../shared/lib/well-formed';
import { archiveKey, sharedModeKey } from './account-space';
import type { ImportSource, V1Summary } from './types';
import { SYNC_FORMAT } from './sync-limits';

export type V1Section = 'route' | 'lab' | 'campaign' | 'systems';
export type V1Keys = Readonly<Record<V1Section, string>>;
export type V1Parsers = Readonly<Record<V1Section, (raw: unknown) => unknown>>;

export const V1_SECTIONS: readonly V1Section[] = ['route', 'lab', 'campaign', 'systems'];
const IMPORTED_MARK_KEY = 'taller-v1-importado-marca';
const EXPORT_ONLY_KEYS = ['lab', 'campaign', 'systems', 'exportedAt'];

export interface V1Candidate {
  readonly texts: Readonly<Partial<Record<V1Section, string>>>;
  readonly summary: V1Summary;
}

export interface ImportBody {
  readonly format: 2;
  readonly importId: string;
  readonly epoch: number;
  readonly source: ImportSource;
  readonly raw: string;
  readonly normalized: Readonly<Partial<Record<V1Section, unknown>>>;
  readonly confirm: boolean;
}

export interface ImportTicket {
  readonly importId: string;
  readonly epoch: number;
  readonly confirm: boolean;
}

function isEmptyObject(value: unknown): boolean {
  return isPlainObject(value) && Object.keys(value).length === 0;
}

function isEmptyList(value: unknown): boolean {
  return value === undefined || (Array.isArray(value) && value.length === 0);
}

function isBlankNotes(notes: unknown): boolean {
  if (!isPlainObject(notes)) return true;
  return Object.values(notes).every(
    (language) =>
      !isPlainObject(language) ||
      Object.values(language).every((text) => text === '' || text === undefined),
  );
}

// A blank route is what F8's «Borrar todo» leaves behind: not a v1 to import (F8 spec :917, :931).
const BLANK: Readonly<Record<V1Section, (value: Record<string, unknown>) => boolean>> = {
  route: (value) =>
    isEmptyList(value.completed) &&
    isEmptyList(value.milestones) &&
    isEmptyList(value.favorites) &&
    (value.quizAnswers === undefined || isEmptyObject(value.quizAnswers)) &&
    isBlankNotes(value.notes),
  lab: (value) => value.records === undefined || isEmptyObject(value.records),
  campaign: (value) =>
    (value.seals === undefined || isEmptyObject(value.seals)) &&
    (value.checkpoints === undefined || isEmptyObject(value.checkpoints)),
  systems: (value) => value.records === undefined || isEmptyObject(value.records),
};

function isSolved(record: Record<string, unknown>): boolean {
  return typeof record.solvedAt === 'number' && record.solvedAt > 0;
}

function resultTimeOf(record: Record<string, unknown>): number | null {
  const time = isPlainObject(record.result) ? record.result.time : undefined;
  return typeof time === 'number' && !Number.isNaN(new Date(time).getTime()) ? time : null;
}

export function summarizeLab(raw: unknown): V1Summary {
  const values = isPlainObject(raw) && isPlainObject(raw.records) ? Object.values(raw.records) : [];
  const records = values.filter(isPlainObject);
  const times = records.map(resultTimeOf).filter((time): time is number => time !== null);
  const lastResultAt = times.length > 0 ? new Date(Math.max(...times)).toISOString() : null;
  return { solvedCount: records.filter(isSolved).length, lastResultAt };
}

function readText(storage: StorageLike, key: string): string | null | undefined {
  try {
    return storage.getItem(key);
  } catch {
    return undefined;
  }
}

// The raw of D1b: a JSON object with the stored text of each v1 key.
function rawOf(texts: V1Candidate['texts'], keys: V1Keys): string {
  const stored: Record<string, string> = {};
  for (const section of V1_SECTIONS) {
    const text = texts[section];
    if (text !== undefined) stored[keys[section]] = wellFormed(text);
  }
  return JSON.stringify(stored);
}

// `imports` are the sends that may have reached the server. A mark without the list is permanent.
interface ImportedMark {
  readonly userId: number;
  readonly imports?: readonly string[];
  // The texts the server confirmed but no archive could take: not offered again while they last.
  readonly done?: string;
}

function readMark(storage: StorageLike): ImportedMark | null {
  const text = readText(storage, IMPORTED_MARK_KEY);
  if (typeof text !== 'string') return null;
  try {
    const mark: unknown = JSON.parse(text);
    if (!isPlainObject(mark) || typeof mark.userId !== 'number') return null;
    const { userId, imports, done } = mark;
    if (typeof done === 'string') return { userId, done };
    return Array.isArray(imports) ? { userId, imports: imports as string[] } : { userId };
  } catch {
    return null;
  }
}

// False when the storage did not take it: what was there stays.
function writeMark(storage: StorageLike, mark: ImportedMark): boolean {
  try {
    storage.setItem(IMPORTED_MARK_KEY, JSON.stringify(mark));
    return true;
  } catch {
    return false;
  }
}

// By another account, or already in this one with these very texts.
function isTaken(storage: StorageLike, userId: number, texts: V1Candidate['texts']): boolean {
  return (
    isImportedByOtherAccount(storage, userId) || readMark(storage)?.done === fingerprintOf(texts)
  );
}

// Short on purpose: the mark that carries it must fit in a full storage.
function fingerprintOf(texts: V1Candidate['texts']): string {
  return sha256Hex(JSON.stringify(V1_SECTIONS.map((section) => texts[section] ?? null))).slice(
    0,
    16,
  );
}

export function isImportedByOtherAccount(storage: StorageLike, userId: number): boolean {
  const mark = readMark(storage);
  return mark !== null && mark.userId !== userId;
}

export function readV1Candidate(
  storage: StorageLike,
  keys: V1Keys,
  userId: number,
): V1Candidate | null {
  const texts: Partial<Record<V1Section, string>> = {};
  let somethingToImport = false;
  for (const section of V1_SECTIONS) {
    const text = readText(storage, keys[section]);
    if (text === undefined) return null;
    if (text === null) continue;
    let value: unknown;
    try {
      value = JSON.parse(text);
    } catch {
      return null;
    }
    if (!isPlainObject(value)) return null;
    texts[section] = text;
    if (!BLANK[section](value)) somethingToImport = true;
  }
  if (!somethingToImport) return null;
  if (isTaken(storage, userId, texts)) return null;
  const lab = texts.lab === undefined ? undefined : (JSON.parse(texts.lab) as unknown);
  return { texts, summary: summarizeLab(lab) };
}

function normalize(
  sections: Partial<Record<V1Section, unknown>>,
  parsers: V1Parsers,
): ImportBody['normalized'] {
  const normalized: Partial<Record<V1Section, unknown>> = {};
  for (const section of V1_SECTIONS) {
    if (sections[section] !== undefined)
      normalized[section] = wellFormedDeep(parsers[section](sections[section]));
  }
  return normalized;
}

export function storageImportBody(
  candidate: V1Candidate,
  keys: V1Keys,
  parsers: V1Parsers,
  ticket: ImportTicket,
): ImportBody {
  const sections: Partial<Record<V1Section, unknown>> = {};
  for (const section of V1_SECTIONS) {
    const text = candidate.texts[section];
    if (text !== undefined) sections[section] = JSON.parse(text) as unknown;
  }
  const raw = rawOf(candidate.texts, keys);
  return {
    format: SYNC_FORMAT,
    ...ticket,
    source: 'storage',
    raw,
    normalized: normalize(sections, parsers),
  };
}

export function exportImportBody(
  text: string,
  parsers: V1Parsers,
  ticket: ImportTicket,
): ImportBody {
  const raw = wellFormed(text);
  const file: unknown = JSON.parse(raw);
  if (!isPlainObject(file)) throw new Error('El archivo no es una copia del progreso.');
  const route = Object.fromEntries(
    Object.entries(file).filter(([key]) => !EXPORT_ONLY_KEYS.includes(key)),
  );
  const sections = {
    route,
    lab: file.lab,
    campaign: file.campaign,
    systems: file.systems,
  };
  return {
    format: SYNC_FORMAT,
    ...ticket,
    source: 'export',
    raw,
    normalized: normalize(sections, parsers),
  };
}

// Null when there is an archive that cannot be read: writing over it would discard what it holds.
function archivedImports(storage: StorageLike, userId: number): unknown[] | null {
  const text = readText(storage, archiveKey(userId));
  if (text === null) return [];
  if (text === undefined) return null;
  try {
    const archive: unknown = JSON.parse(text);
    if (!isPlainObject(archive) || archive.format !== 1) return null;
    return Array.isArray(archive.imports) ? archive.imports : null;
  } catch {
    return null;
  }
}

function writeArchive(storage: StorageLike, userId: number, imports: unknown[]): boolean {
  try {
    storage.setItem(archiveKey(userId), JSON.stringify({ format: 1, imports }));
    return true;
  } catch {
    return false;
  }
}

function appendToArchive(storage: StorageLike, userId: number, added: unknown): boolean {
  const imports = archivedImports(storage, userId);
  return imports !== null && writeArchive(storage, userId, [...imports, added]);
}

// From the first import that may have reached the server, the v1 keys belong to that account: a tab
// opened before D1c keeps saving its whole progress there.
export function markAsImported(storage: StorageLike, userId: number, importId: string): void {
  const mark = readMark(storage);
  if (mark === null) {
    writeMark(storage, { userId, imports: [importId] });
    return;
  }
  if (mark.userId !== userId || mark.imports === undefined) return;
  if (mark.imports.includes(importId)) return;
  // A send that cannot be listed must not lose the mark to another one's refusal: the permanent
  // mark is shorter, so a full storage takes it.
  if (!writeMark(storage, { userId, imports: [...mark.imports, importId] }))
    writeMark(storage, { userId });
}

// Only for a send that certainly applied nothing. The mark goes with the last one.
export function withdrawImport(storage: StorageLike, importId: string): void {
  const mark = readMark(storage);
  if (mark?.imports === undefined) return;
  const imports = mark.imports.filter((sent) => sent !== importId);
  if (imports.length > 0) {
    writeMark(storage, { userId: mark.userId, imports });
    return;
  }
  try {
    storage.removeItem(IMPORTED_MARK_KEY);
  } catch {
    // The mark stays: the v1 is then kept from other accounts, which loses nothing.
  }
}

interface ArchivedSection {
  readonly entries: Readonly<Record<string, string>>;
  readonly imported: readonly string[];
}

// The archive holds the text that was sent. A section that changed since then was not imported, so
// its keys stay where they are.
function archivedSection(
  storage: StorageLike,
  key: string,
  sent: string | undefined,
): ArchivedSection {
  const stored = readText(storage, key);
  const unchanged = stored === (sent ?? null);
  const entries: Record<string, string> = {};
  if (sent !== undefined) entries[key] = sent;
  if (!unchanged) return { entries, imported: [] };
  for (const backupKey of backupKeysFor(key)) {
    const text = readText(storage, backupKey);
    if (typeof text === 'string') entries[backupKey] = text;
  }
  return { entries, imported: Object.keys(entries) };
}

// FR-072: after a 201 or 200, the v1 keys and their backups move to the account's archive.
export function archiveV1(
  storage: StorageLike,
  keys: V1Keys,
  userId: number,
  entry: { readonly importId: string; readonly importedAt: string },
  sent: V1Candidate,
): boolean {
  const sections = V1_SECTIONS.map((section) =>
    archivedSection(storage, keys[section], sent.texts[section]),
  );
  const entries: Record<string, string> = Object.assign(
    {},
    ...sections.map((section) => section.entries),
  );
  // A shared computer keeps no copy: the server holds the text that was sent.
  const written =
    readText(storage, sharedModeKey(userId)) === '1' ||
    appendToArchive(storage, userId, { ...entry, entries });
  if (written) {
    for (const key of sections.flatMap((section) => section.imported)) storage.removeItem(key);
  }
  // After the removal: a full storage has room for the mark then.
  markAsImported(storage, userId, entry.importId);
  // The v1 keys stay without an archive: the mark says they are in the account all the same.
  if (!written && !isImportedByOtherAccount(storage, userId))
    writeMark(storage, { userId, done: fingerprintOf(sent.texts) });
  return written;
}
