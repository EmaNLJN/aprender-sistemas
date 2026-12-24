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

export function boundProgressStorage(): ProgressStorageBinding | null {
  return binding;
}
