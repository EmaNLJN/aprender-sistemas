import type { ContentCopy, ContentCopyStore } from './content-copy';

export interface FakeCopyStore extends ContentCopyStore {
  readonly writes: ContentCopy[];
  readonly events: string[];
  stored(): unknown;
}

export interface FakeCopyFailures {
  readonly write?: boolean;
  readonly clear?: boolean;
}

export function createFakeCopyStore(
  initial: unknown = null,
  failures: FakeCopyFailures = {},
): FakeCopyStore {
  let record = initial;
  const writes: ContentCopy[] = [];
  const events: string[] = [];
  return {
    writes,
    events,
    stored: () => record,
    async read() {
      events.push('read');
      return record;
    },
    async write(copy) {
      events.push('write');
      writes.push(copy);
      if (failures.write === true) return false;
      record = copy;
      return true;
    },
    async clear() {
      events.push('clear');
      if (failures.clear === true) return false;
      record = null;
      return true;
    },
  };
}
