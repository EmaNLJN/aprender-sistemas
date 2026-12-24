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
  let mark: string | null = null;
  let cleared = 0;
  const writes: ContentCopy[] = [];
  const events: string[] = [];
  const forget = (): string => {
    record = null;
    cleared += 1;
    mark = `mark-${cleared}`;
    return mark;
  };
  return {
    writes,
    events,
    stored: () => record,
    async read() {
      events.push('read');
      return { record, mark };
    },
    async write(copy, expected) {
      events.push('write');
      writes.push(copy);
      if (failures.write === true) return false;
      if (expected !== mark) {
        forget();
        return false;
      }
      record = copy;
      return true;
    },
    async clear() {
      events.push('clear');
      return failures.clear === true ? null : forget();
    },
  };
}
