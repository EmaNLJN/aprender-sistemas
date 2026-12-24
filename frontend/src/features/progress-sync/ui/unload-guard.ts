import type { StoreApi } from 'zustand/vanilla';
import type { ProgressSyncState } from '../model/types';

export function watchUnloadGuard(
  store: StoreApi<ProgressSyncState>,
  target: EventTarget,
  chosenExit: () => 'reload' | 'link' | null,
): () => void {
  const ask = (event: Event): void => {
    const exit = chosenExit();
    // Without a connection the page of a link may not come, and what comes instead asks nothing.
    const linkArrives = exit === 'link' && store.getState().status !== 'offline';
    if (exit !== 'reload' && !linkArrives) event.preventDefault();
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
