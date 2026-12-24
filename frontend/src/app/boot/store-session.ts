import { sessionStore, type SessionSnapshot } from '../../entities/session';
import type { StorageLike } from '../../shared/lib/versioned-storage';
import { forgetRememberedAccount } from '../progress-sync/remembered-account';

// A signed-out answer also covers a deleted account and a sign-out from another device.
export function storeSessionSnapshot(snapshot: SessionSnapshot, local: StorageLike | null): void {
  sessionStore.getState().applySnapshot(snapshot);
  if (snapshot.user === null) forgetRememberedAccount(local);
}
