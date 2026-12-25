import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createStore } from 'zustand/vanilla';
import {
  ROUTE_PROGRESS_KEY,
  blankRouteProgress,
  createRouteStore,
  type GuideData,
  type RouteStore,
} from '../../entities/guide';
import type { ProgressSync, ProgressSyncState } from '../../features/progress-sync';
import { syncStateFactory } from '../../features/progress-sync/ui/sync-state.factory';
import { useRouteSummary } from './shell-state';

const step = (id: string) => ({ id });

// Three steps in Rust and four in Go: the totals below are counted by hand from this.
const guide = {
  tracks: {
    rust: { modules: [{ steps: [step('r1'), step('r2')] }, { steps: [step('r3')] }] },
    go: { modules: [{ steps: [step('g1'), step('g2'), step('g3'), step('g4')] }] },
  },
  resources: [],
} as unknown as GuideData;

function memoryStorage(saved?: object) {
  const items = new Map<string, string>();
  if (saved) items.set(ROUTE_PROGRESS_KEY, JSON.stringify(saved));
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
}

function openedStore(completed: string[] = []): RouteStore {
  const store = createRouteStore();
  store.open(guide, { storage: memoryStorage({ ...blankRouteProgress(), completed }) });
  return store;
}

function syncEngine() {
  const state = createStore<ProgressSyncState>(() => syncStateFactory.build());
  return { state } satisfies Pick<ProgressSync, 'state'>;
}

describe('useRouteSummary', () => {
  it('is null before the content, without reading the store that is not open yet', () => {
    const unopened = createRouteStore();

    const { result } = renderHook(() => useRouteSummary(null, syncEngine(), unopened));

    expect(result.current).toBeNull();
  });

  it('counts the completed steps of the active track and rounds the percentage', () => {
    const store = openedStore(['r1', 'g1']);

    const { result } = renderHook(() => useRouteSummary(guide, syncEngine(), store));

    expect(result.current).toEqual({
      language: 'rust',
      done: 1,
      total: 3,
      percent: 33,
      keptInBrowser: true,
    });
  });

  it('follows the writes of the route', () => {
    const store = openedStore();
    const { result } = renderHook(() => useRouteSummary(guide, syncEngine(), store));

    act(() => {
      store.getProgress().language = 'go';
      store.toggleMark('completed', 'g2');
    });

    expect(result.current).toMatchObject({ language: 'go', done: 1, total: 4, percent: 25 });
  });

  it('follows the storage mode, which changes without a write of the route', () => {
    const route = openedStore();
    let inBrowser = true;
    const store: RouteStore = { ...route, storageAvailable: () => inBrowser };
    const sync = syncEngine();
    const { result } = renderHook(() => useRouteSummary(guide, sync, store));
    expect(result.current?.keptInBrowser).toBe(true);

    act(() => {
      inBrowser = false;
      sync.state.setState({ mode: 'shared' });
    });

    expect(result.current?.keptInBrowser).toBe(false);
  });
});

describe('the route of the shell', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.resetModules();
  });

  async function freshShell() {
    const shell = await import('./shell-state');
    const { routeStore } = await import('../../entities/guide');
    return { ...shell, routeStore };
  }

  const savedRoute = () => JSON.parse(localStorage.getItem(ROUTE_PROGRESS_KEY) ?? 'null');

  it('opens the store of the route without writing, and reports nothing to warn about', async () => {
    const { openRoute, currentLanguage } = await freshShell();

    expect(openRoute(guide)).toBe('');
    expect(currentLanguage()).toBe('rust');
    expect(savedRoute()).toBeNull();
  });

  it('reports the load warning of the route', async () => {
    localStorage.setItem(ROUTE_PROGRESS_KEY, '{');
    const { openRoute } = await freshShell();

    expect(openRoute(guide)).toContain('del recorrido');
  });

  it('changes the language in memory and writes it only when asked to save', async () => {
    const { openRoute, currentLanguage, setLanguageInMemory, saveRoute, routeStore } =
      await freshShell();
    openRoute(guide);

    setLanguageInMemory('go');
    expect(currentLanguage()).toBe('go');
    expect(routeStore.getProgress().language).toBe('go');
    expect(savedRoute()).toBeNull();

    saveRoute();
    expect(savedRoute().language).toBe('go');
  });
});
