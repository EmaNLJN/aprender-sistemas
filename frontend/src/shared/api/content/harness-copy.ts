import { isPlainObject } from '../../lib/is-plain-object';
import { COPY_FORMAT, usableCopy, type ContentCopy } from './content-copy';

export interface HarnessData {
  readonly rust: string;
  readonly go: string;
}

export interface CopiedHarness {
  readonly etag: string;
  readonly data: HarnessData;
}

function isHarnessData(value: unknown): value is HarnessData {
  return isPlainObject(value) && typeof value.rust === 'string' && typeof value.go === 'string';
}

export function harnessToCarry(record: unknown): CopiedHarness | null {
  if (!isPlainObject(record) || record.format !== COPY_FORMAT || !isPlainObject(record.portions))
    return null;
  const harness = record.portions.harness;
  if (!isPlainObject(harness) || typeof harness.etag !== 'string' || !isHarnessData(harness.data))
    return null;
  return { etag: harness.etag, data: { rust: harness.data.rust, go: harness.data.go } };
}

export function harnessOf(record: unknown): CopiedHarness | null {
  return usableCopy(record) === null ? null : harnessToCarry(record);
}

export function withHarness(copy: ContentCopy, harness: CopiedHarness | null): ContentCopy {
  if (harness === null) return copy;
  const portions = { ...copy.portions, harness };
  return { ...copy, portions };
}
