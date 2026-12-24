import type { StorageLike } from './versioned-storage';

export type ProgressPersistence = 'browser' | 'memory' | 'blocked';

export interface ProgressStorageBinding {
  readonly storage: StorageLike;
  persistence(): ProgressPersistence;
}

let binding: ProgressStorageBinding | null = null;

// D1c binds the account space before the views open the four stores (research-d1c.md, R2).
export function bindProgressStorage(next: ProgressStorageBinding | null): void {
  binding = next;
}

const mergeWatchers = new Map<string, (own: unknown) => void>();

// A store is about to merge what another tab saved under `key`: `own` is what this tab holds.
export function watchMerge(key: string, watcher: (own: unknown) => void): void {
  mergeWatchers.set(key, watcher);
}

export function announceMerge(key: string, own: unknown): void {
  mergeWatchers.get(key)?.(own);
}

export function boundProgressStorage(): ProgressStorageBinding | null {
  return binding;
}
