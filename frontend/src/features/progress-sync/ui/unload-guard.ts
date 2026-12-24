import type { StoreApi } from 'zustand/vanilla';
import type { ProgressSyncState } from '../model/types';

export function watchUnloadGuard(
  store: StoreApi<ProgressSyncState>,
  target: EventTarget,
  reloadWasChosen: () => boolean,
): () => void {
  const ask = (event: Event): void => {
    if (!reloadWasChosen()) event.preventDefault();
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
  const unsubscribe = store.subscribe(listenIfSomethingWouldBeLost);
  return () => {
    unsubscribe();
    target.removeEventListener('beforeunload', ask);
  };
}
