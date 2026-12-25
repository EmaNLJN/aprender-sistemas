import type { ProgressSync } from './types';

let shared: ProgressSync | null = null;

// The engine once it runs: null without an account, or while the document leaves it.
export function shareProgressSync(sync: ProgressSync | null): void {
  shared = sync;
}

export function currentProgressSync(): ProgressSync | null {
  return shared;
}
