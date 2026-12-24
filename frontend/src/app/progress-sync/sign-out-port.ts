import { sessionStore } from '../../entities/session';
import {
  EPOCH_COPY_KEY,
  createSpaceStorage,
  createTabStorage,
  queuedIds,
  type EnumerableStorage,
  type SpaceStorage,
} from '../../features/progress-sync';
import type { SignOutProgress } from '../../features/sign-in';
import {
  appProgressSync,
  bootedProgressSync,
  browserEnvironment,
  endRunningProgressSync,
  type ProgressEnvironment,
} from './app-progress-sync';
import { tellTabs } from './tab-channel';
import { forgetRememberedAccount, readRememberedAccount } from './remembered-account';

// «Salir» may come before the engine runs: a slow or failed content, or the privacy notice.
export function createSignOutPort(
  environment: ProgressEnvironment = browserEnvironment,
): SignOutProgress {
  const account = (): number | null =>
    sessionStore.getState().user?.id ?? readRememberedAccount(environment.localStorage());

  function places(): EnumerableStorage[] {
    const local = environment.localStorage();
    const tab = createTabStorage(environment.sessionStorage());
    return local === null ? [tab] : [local, tab];
  }

  function unsentOf(userId: number): number {
    return new Set(places().flatMap((place) => queuedIds(place, userId))).size;
  }

  function spaceOf(userId: number): SpaceStorage {
    const [first, ...others] = places();
    return createSpaceStorage(userId, first, ...others);
  }

  // What was set aside by a «Borrar todo» stays, as the engine leaves it.
  function discardSpace(userId: number): void {
    const space = spaceOf(userId);
    const setAside = space.getItem(EPOCH_COPY_KEY);
    space.clear();
    if (setAside !== null) space.setItem(EPOCH_COPY_KEY, setAside);
  }

  return {
    async flushNow() {
      if (await bootedProgressSync()) return appProgressSync().flushNow();
      const userId = account();
      const count = userId === null ? 0 : unsentOf(userId);
      return count === 0 ? { kind: 'sent' } : { kind: 'left', count, reason: 'error' };
    },
    afterSignOut(choice) {
      const userId = account();
      if (!endRunningProgressSync(choice) && userId !== null) {
        if (choice === 'discard' || unsentOf(userId) === 0) discardSpace(userId);
      }
      forgetRememberedAccount(environment.localStorage());
      if (userId !== null) tellTabs(userId, 'signed-out');
    },
    forgetAccount() {
      const userId = account();
      appProgressSync().discardEpochCopy();
      endRunningProgressSync('discard');
      if (userId !== null) spaceOf(userId).clear();
      forgetRememberedAccount(environment.localStorage());
      if (userId !== null) tellTabs(userId, 'signed-out');
    },
  };
}
