import { describe, expect, it, vi } from 'vitest';
import { createStore } from 'zustand/vanilla';
import type { ProgressSyncState, SyncStatus } from '../model/types';
import { syncStateFactory } from './sync-state.factory';
import { watchUnloadGuard } from './unload-guard';

function guarded(
  initial: Partial<ProgressSyncState> = {},
  chosenExit: () => 'reload' | 'link' | null = () => null,
) {
  const store = createStore<ProgressSyncState>(() => syncStateFactory.build(initial));
  const target = new EventTarget();
  const added = vi.spyOn(target, 'addEventListener');
  watchUnloadGuard(store, target, chosenExit);
  const asks = (): boolean => {
    const event = new Event('beforeunload', { cancelable: true });
    target.dispatchEvent(event);
    return event.defaultPrevented;
  };
  return { store, added, asks };
}

describe('watchUnloadGuard', () => {
  it('asks only while something would be lost', () => {
    const { store, added, asks } = guarded();
    expect(asks()).toBe(false);
    expect(added).not.toHaveBeenCalled();
    store.setState({ lostOnUnload: 2 });
    store.setState({ lostOnUnload: 1 });
    expect(asks()).toBe(true);
    store.setState({ lostOnUnload: 0 });
    expect(asks()).toBe(false);
    store.setState({ lostOnUnload: 3 });
    expect(asks()).toBe(true);
  });

  it('asks about a loss that was already there', () => {
    expect(guarded({ mode: 'shared', lostOnUnload: 1 }).asks()).toBe(true);
  });

  it.each<['reload' | 'link', boolean]>([
    ['link', true],
    ['reload', false],
  ])('with another account in the session, a chosen %s asks: %s', (exit, asks) => {
    const accountMismatch = { lostOnReload: 2 };
    const guard = guarded({ mode: 'shared', accountMismatch, lostOnUnload: 2 }, () => exit);
    expect(guard.asks()).toBe(asks);
  });

  it.each<['reload' | 'link', SyncStatus, boolean]>([
    ['reload', 'synced', false],
    ['reload', 'offline', false],
    ['link', 'pending', false],
    ['link', 'error', false],
    ['link', 'offline', true],
  ])('with a chosen %s while %s, asks: %s', (exit, status, asks) => {
    const guard = guarded({ mode: 'shared', status, lostOnUnload: 2 }, () => exit);
    expect(guard.asks()).toBe(asks);
  });
});
