import { useSyncExternalStore } from 'react';

const NARROW_SCREEN = '(max-width: 900px)';

function subscribe(onChange: () => void): () => void {
  const query = window.matchMedia?.(NARROW_SCREEN);
  query?.addEventListener('change', onChange);
  return () => query?.removeEventListener('change', onChange);
}

const isNarrow = (): boolean => window.matchMedia?.(NARROW_SCREEN).matches ?? false;

const useNarrowScreen = (): boolean => useSyncExternalStore(subscribe, isNarrow);

export default useNarrowScreen;
