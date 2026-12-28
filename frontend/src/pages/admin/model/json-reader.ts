import { isPlainObject } from '../../../shared/lib/is-plain-object';

export class UnexpectedShape extends Error {}

export type JsonRecord = Readonly<Record<string, unknown>>;

export function recordAt(value: unknown, path: string): JsonRecord {
  if (!isPlainObject(value)) throw new UnexpectedShape(path);
  return value;
}

export function childAt(record: JsonRecord, key: string): JsonRecord {
  return recordAt(record[key], key);
}

export function numberAt(record: JsonRecord, key: string): number {
  const value = record[key];
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new UnexpectedShape(key);
  return value;
}

export function nullableNumberAt(record: JsonRecord, key: string): number | null {
  return record[key] === null ? null : numberAt(record, key);
}

export function stringAt(record: JsonRecord, key: string): string {
  const value = record[key];
  if (typeof value !== 'string') throw new UnexpectedShape(key);
  return value;
}

export function nullableStringAt(record: JsonRecord, key: string): string | null {
  return record[key] === null ? null : stringAt(record, key);
}

export function booleanAt(record: JsonRecord, key: string): boolean {
  const value = record[key];
  if (typeof value !== 'boolean') throw new UnexpectedShape(key);
  return value;
}

export function nullableBooleanAt(record: JsonRecord, key: string): boolean | null {
  return record[key] === null ? null : booleanAt(record, key);
}

export function oneOfAt<T extends string>(
  record: JsonRecord,
  key: string,
  options: readonly T[],
): T {
  const value = record[key];
  const match = options.find((option) => option === value);
  if (match === undefined) throw new UnexpectedShape(key);
  return match;
}

export function listAt<T>(record: JsonRecord, key: string, item: (value: unknown) => T): T[] {
  const value = record[key];
  if (!Array.isArray(value)) throw new UnexpectedShape(key);
  return value.map((entry: unknown) => item(entry));
}

export function readOrNull<T>(read: () => T): T | null {
  try {
    return read();
  } catch (error) {
    if (error instanceof UnexpectedShape) return null;
    throw error;
  }
}
