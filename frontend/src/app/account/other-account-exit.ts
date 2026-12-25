import { createStore } from 'zustand/vanilla';
import type { UnsentFile } from '../../features/progress-sync';
import { appProgressSync, reloadLeavingAccount } from '../progress-sync/app-progress-sync';

// What the reload would lose, taken from the engine before it goes.
interface LeftBehind {
  readonly lost: number;
  readonly file: UnsentFile | null;
}

export const otherAccountExit = createStore<{ readonly leftBehind: LeftBehind | null }>(() => ({
  leftBehind: null,
}));

// The one way out of a document whose account changed by a sign-in in this tab (F13 FR-016).
export function leaveForOtherAccount(): void {
  // Two waits may share that sign-in: the first one has already taken what there was.
  if (otherAccountExit.getState().leftBehind !== null) return;
  const sync = appProgressSync();
  const { mode, lostOnUnload, accountMismatch } = sync.state.getState();
  if (mode === 'browser' || lostOnUnload === 0) reloadLeavingAccount();
  // With the dialog of the other account already open, that one offers the copy.
  else if (accountMismatch === null) {
    otherAccountExit.setState({
      leftBehind: { lost: lostOnUnload, file: sync.downloadUnsent() },
    });
  }
}
