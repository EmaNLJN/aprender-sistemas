import { describe, expect, it, vi } from 'vitest';
import { createStore } from 'zustand/vanilla';
import type { ProgressSyncState } from '../model/types';
import { syncStateFactory } from './sync-state.factory';
import { watchUnloadGuard } from './unload-guard';

function guarded(initial: Partial<ProgressSyncState> = {}, reloadWasChosen = () => false) {
  const store = createStore<ProgressSyncState>(() => syncStateFactory.build(initial));
  const target = new EventTarget();
  const added = vi.spyOn(target, 'addEventListener');
  const stop = watchUnloadGuard(store, target, reloadWasChosen);
  const asks = (): boolean => {
    const event = new Event('beforeunload', { cancelable: true });
    target.dispatchEvent(event);
    return event.defaultPrevented;
  };
  return { store, added, asks, stop };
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

  it('lets an exit the student chose go without asking', () => {
    expect(guarded({ mode: 'shared', lostOnUnload: 2 }, () => true).asks()).toBe(false);
  });

  it('stops asking when told to', () => {
    const { store, asks, stop } = guarded({ lostOnUnload: 1 });
    stop();
    expect(asks()).toBe(false);
    store.setState({ lostOnUnload: 0 });
    store.setState({ lostOnUnload: 2 });
    expect(asks()).toBe(false);
  });
});
