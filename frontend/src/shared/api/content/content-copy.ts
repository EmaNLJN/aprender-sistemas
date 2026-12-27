import { isPlainObject } from '../../lib/is-plain-object';
import type { ContentReading, ReadingOrigin } from './content-source';
import { PORTION_NAMES, findPortionProblem, type PortionName } from './portions';

// Raise it whenever the shape of a portion changes, so stored copies are dropped (FR-018).
export const COPY_FORMAT = 2;

export interface CopiedPortion {
  readonly etag: string;
  readonly data: unknown;
}

export interface ContentCopy {
  readonly format: number;
  readonly version: string;
  readonly confirmedAt: string;
  readonly portions: Readonly<Record<PortionName, CopiedPortion>>;
}

export interface StoredCopy {
  readonly record: unknown;
  readonly mark: string | null;
}

// The mark changes on every clear: a write made with an older one forgets the copy instead.
export interface ContentCopyStore {
  read(): Promise<StoredCopy>;
  write(copy: ContentCopy, mark: string | null): Promise<boolean>;
  clear(): Promise<string | null>;
}

function copiedPortion(name: PortionName, value: unknown): CopiedPortion | null {
  if (!isPlainObject(value) || typeof value.etag !== 'string') return null;
  return findPortionProblem(name, value.data) === null
    ? { etag: value.etag, data: value.data }
    : null;
}

export function isOfOtherFormat(record: unknown): boolean {
  return isPlainObject(record) && record.format !== COPY_FORMAT;
}

export function usableCopy(record: unknown): ContentCopy | null {
  if (!isPlainObject(record) || record.format !== COPY_FORMAT) return null;
  const { version, confirmedAt, portions } = record;
  if (typeof version !== 'string' || typeof confirmedAt !== 'string') return null;
  if (Number.isNaN(Date.parse(confirmedAt))) return null;
  if (!isPlainObject(portions)) return null;
  const copied: Partial<Record<PortionName, CopiedPortion>> = {};
  for (const name of PORTION_NAMES) {
    const portion = copiedPortion(name, portions[name]);
    if (portion === null) return null;
    copied[name] = portion;
  }
  return {
    format: COPY_FORMAT,
    version,
    confirmedAt,
    portions: copied as Record<PortionName, CopiedPortion>,
  };
}

export function copyOf(reading: ContentReading): ContentCopy {
  const portions: Partial<Record<PortionName, CopiedPortion>> = {};
  for (const portion of reading.portions)
    portions[portion.name] = { etag: portion.etag, data: portion.data };
  return {
    format: COPY_FORMAT,
    version: reading.version,
    confirmedAt: reading.confirmedAt,
    portions: portions as Record<PortionName, CopiedPortion>,
  };
}

export function readingOf(
  copy: ContentCopy,
  origin: Exclude<ReadingOrigin, 'server'>,
  confirmedAt: string,
  copyMark: string | null,
): ContentReading {
  return {
    version: copy.version,
    origin,
    confirmedAt,
    copyMark,
    replacedOtherFormat: false,
    portions: PORTION_NAMES.map((name) => ({
      name,
      version: copy.version,
      etag: copy.portions[name].etag,
      data: copy.portions[name].data,
    })),
  };
}
