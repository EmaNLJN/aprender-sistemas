import { useSyncExternalStore } from 'react';

const NARROW_SCREEN = '(max-width: 900px)';

function subscribe(onChange: () => void): () => void {
  const query = window.matchMedia?.(NARROW_SCREEN);
  query?.addEventListener('change', onChange);
  return () => query?.removeEventListener('change', onChange);
}

const isNarrow = (): boolean => window.matchMedia?.(NARROW_SCREEN).matches ?? false;

// Without a window the index is drawn open: qa/atlas-check.ts reads the page that way.
const withoutWindow = (): boolean => false;

const useNarrowScreen = (): boolean => useSyncExternalStore(subscribe, isNarrow, withoutWindow);

export default useNarrowScreen;
