import { isPlainObject } from '../../lib/is-plain-object';
import type { ContentFetch } from './api-content-source';
import { usableCopy, type ContentCopyStore } from './content-copy';
import { harnessOf, withHarness, type CopiedHarness, type HarnessData } from './harness-copy';
import type { ContentCopyUpdates } from './indexeddb-copy-store';

export const HARNESS_PATH = '/api/harness';

export interface HarnessHolderOptions {
  readonly fetch: ContentFetch;
  readonly copies: Pick<ContentCopyStore, 'read'> & ContentCopyUpdates;
}

export interface HarnessHolder {
  current(): HarnessData | null;
  refresh(): Promise<void>;
  subscribe(listener: () => void): () => void;
}

const OK = 200;

function parseHarness(text: string): HarnessData | null {
  try {
    const value: unknown = JSON.parse(text);
    if (!isPlainObject(value) || typeof value.rust !== 'string' || typeof value.go !== 'string')
      return null;
    return { rust: value.rust, go: value.go };
  } catch {
    return null;
  }
}

export function createHarnessHolder({ fetch, copies }: HarnessHolderOptions): HarnessHolder {
  let known: CopiedHarness | null = null;
  let copyRead = false;
  let inFlight: Promise<void> | null = null;
  const listeners = new Set<() => void>();

  function keep(harness: CopiedHarness | null): void {
    if (harness === null || harness.etag === known?.etag) return;
    known = harness;
    for (const listener of listeners) listener();
  }

  async function readCopyOnce(): Promise<void> {
    if (copyRead) return;
    copyRead = true;
    const { record } = await copies.read();
    keep(harnessOf(record));
  }

  async function download(): Promise<CopiedHarness | null> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (known !== null) headers['If-None-Match'] = known.etag;
    const request: RequestInit = { method: 'GET', credentials: 'same-origin', headers };
    const response = await fetch(HARNESS_PATH, request);
    if (response.status !== OK) return null;
    const etag = response.headers.get('ETag');
    const data = parseHarness(await response.text());
    return etag === null || data === null ? null : { etag, data };
  }

  async function save(harness: CopiedHarness): Promise<void> {
    await copies.update((record) => {
      const copy = usableCopy(record);
      return copy === null ? null : withHarness(copy, harness);
    });
  }

  async function revalidate(): Promise<void> {
    try {
      await readCopyOnce();
      const downloaded = await download();
      if (downloaded === null) return;
      keep(downloaded);
      await save(downloaded);
    } catch {
      return;
    }
  }

  return {
    current: () => known?.data ?? null,
    // One request at a time: a second one could let the copy overwrite a newer template.
    refresh() {
      inFlight ??= revalidate().finally(() => {
        inFlight = null;
      });
      return inFlight;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
