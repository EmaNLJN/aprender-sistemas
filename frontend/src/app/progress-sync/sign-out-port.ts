import { sessionStore } from '../../entities/session';
import {
  createSpaceStorage,
  createTabStorage,
  lostSince,
  queuedIds,
  type EnumerableStorage,
  type SpaceStorage,
} from '../../features/progress-sync';
import type { SignOutProgress } from '../../features/sign-in';
import {
  appProgressSync,
  bootedProgressSync,
  browserEnvironment,
  chooseMode,
  discardSpace,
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

  return {
    async flushNow() {
      if (await bootedProgressSync()) {
        const sync = appProgressSync();
        const before = sync.state.getState();
        const outcome = await sync.flushNow();
        if (outcome.kind === 'sent') {
          const lost = lostSince(before, sync.state.getState());
          return lost === null ? outcome : { kind: 'left', ...lost, keepable: false };
        }
        return { ...outcome, keepable: sync.state.getState().mode === 'browser' };
      }
      const userId = account();
      const count = userId === null ? 0 : unsentOf(userId);
      if (userId === null || count === 0) return { kind: 'sent' };
      const tab = createTabStorage(environment.sessionStorage());
      // A queue of the tab is one the browser did not take: it goes away with the tab.
      const keepable =
        chooseMode(environment.localStorage(), userId) === 'browser' &&
        queuedIds(tab, userId).length === 0;
      return { kind: 'left', count, reason: 'error', keepable };
    },
    afterSignOut(choice) {
      const userId = account();
      if (!endRunningProgressSync(choice) && userId !== null) {
        if (choice === 'discard' || unsentOf(userId) === 0) discardSpace(userId, places());
      }
      // Another account may have signed in to this browser: its memory and its tabs are not ours.
      const local = environment.localStorage();
      if (readRememberedAccount(local) === userId) forgetRememberedAccount(local);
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
