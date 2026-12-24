import type { StoreApi } from 'zustand/vanilla';
import type { ProgressSyncState } from '../model/types';

// Without a connection the page of a link may not come, and what comes instead asks nothing. With
// another account in the session the page that comes is theirs: the changes stay behind.
function linkKeepsTheChanges({ status, accountMismatch }: ProgressSyncState): boolean {
  return status !== 'offline' && accountMismatch === null;
}

export function watchUnloadGuard(
  store: StoreApi<ProgressSyncState>,
  target: EventTarget,
  chosenExit: () => 'reload' | 'link' | null,
): void {
  const ask = (event: Event): void => {
    const exit = chosenExit();
    if (exit !== 'reload' && !(exit === 'link' && linkKeepsTheChanges(store.getState()))) {
      event.preventDefault();
    }
  };
  let listening = false;
  // Listening only while there is something to lose: a listener that stays costs the back cache.
  const listenIfSomethingWouldBeLost = ({ lostOnUnload }: ProgressSyncState): void => {
    const somethingWouldBeLost = lostOnUnload > 0;
    if (somethingWouldBeLost === listening) return;
    listening = somethingWouldBeLost;
    if (listening) target.addEventListener('beforeunload', ask);
    else target.removeEventListener('beforeunload', ask);
  };
  listenIfSomethingWouldBeLost(store.getState());
  store.subscribe(listenIfSomethingWouldBeLost);
}
