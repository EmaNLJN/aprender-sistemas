import type { ProgressSync } from './types';

let shared: ProgressSync | null = null;

// For the views outside the account context: the boot stage shares the engine here.
export function shareProgressSync(sync: ProgressSync | null): void {
  shared = sync;
}

export function currentProgressSync(): ProgressSync | null {
  return shared;
}
