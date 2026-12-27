import type { StorageLike } from '../../shared/lib/versioned-storage';

export const REMEMBERED_ACCOUNT_KEY = 'taller-v2-cuenta';

// Which account the space of this browser belongs to, for a boot that cannot ask the server.
export function readRememberedAccount(local: StorageLike | null): number | null {
  const id = Number(local?.getItem(REMEMBERED_ACCOUNT_KEY));
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export function rememberAccount(local: StorageLike, userId: number): void {
  if (readRememberedAccount(local) === userId) return;
  try {
    local.setItem(REMEMBERED_ACCOUNT_KEY, String(userId));
  } catch {
    // A full storage: the next boot without the server keeps the progress in memory.
  }
}

// The tabs of this account follow the key of `followOtherTab`, and start again when it goes away.
export function reloadOtherTabs(local: StorageLike | null): void {
  const userId = readRememberedAccount(local);
  if (local === null || userId === null) return;
  forgetRememberedAccount(local);
  rememberAccount(local, userId);
}

export function forgetRememberedAccount(local: StorageLike | null): void {
  try {
    local?.removeItem(REMEMBERED_ACCOUNT_KEY);
  } catch {
    // Unwritable storage: nothing was remembered through it either.
  }
}
