import { describe, expect, it, vi } from 'vitest';
import { createStore } from 'zustand/vanilla';
import type { ProgressSyncState, StorageMode, SyncStatus } from '../model/types';
import { syncStateFactory } from './sync-state.factory';
import { watchSyncToasts } from './sync-toasts';

const OFFLINE =
  'Sin conexión con el taller. Tus cambios quedan en este navegador y se envían cuando vuelva.';
const OFFLINE_IN_MEMORY =
  'Sin conexión con el taller. Tus cambios viven sólo en esta pestaña: no la cierres hasta que se envíen.';
const ERROR = 'No pudimos sincronizar con el taller. Lo reintentamos solos.';
const ERROR_IN_MEMORY =
  'No pudimos sincronizar con el taller. Lo reintentamos solos; no cierres la pestaña todavía.';
const BACK = 'Listo: tus cambios llegaron a tu cuenta.';

function watched(initial: Partial<ProgressSyncState> = {}) {
  const store = createStore<ProgressSyncState>(() => syncStateFactory.build(initial));
  const notify = vi.fn<(message: string) => void>();
  const stop = watchSyncToasts(store, notify);
  const messages = () => notify.mock.calls.map(([message]) => message);
  return { store, messages, stop };
}

describe('watchSyncToasts', () => {
  it.each<[SyncStatus, StorageMode, string]>([
    ['offline', 'browser', OFFLINE],
    ['offline', 'shared', OFFLINE_IN_MEMORY],
    ['offline', 'blocked', OFFLINE_IN_MEMORY],
    ['error', 'browser', ERROR],
    ['error', 'shared', ERROR_IN_MEMORY],
    ['error', 'blocked', ERROR_IN_MEMORY],
  ])('says the %s of a %s document', (status, mode, message) => {
    const { store, messages } = watched({ mode });
    store.setState({ status });
    expect(messages()).toEqual([message]);
  });

  it('says a failure once, when it starts from a healthy state', () => {
    const { store, messages } = watched({ status: 'pending' });
    store.setState({ status: 'offline' });
    store.setState({ rejectedCount: 1 });
    store.setState({ status: 'error' });
    expect(messages()).toEqual([OFFLINE]);
  });

  it('says nothing about what it finds when it starts', () => {
    const { store, messages } = watched({ status: 'offline', unsentCount: 0 });
    store.setState({ rejectedCount: 1 });
    expect(messages()).toEqual([]);
  });

  it('says nothing about a return with nothing that had waited', () => {
    const { store, messages } = watched({ status: 'offline' });
    store.setState({ status: 'synced' });
    expect(messages()).toEqual([]);
  });

  it('owes the return across pending, and for a change made while offline', () => {
    const { store, messages } = watched({ status: 'offline' });
    store.setState({ unsentCount: 2 });
    store.setState({ status: 'pending' });
    store.setState({ unsentCount: 0 });
    store.setState({ status: 'synced' });
    store.setState({ status: 'pending', unsentCount: 1 });
    store.setState({ status: 'synced', unsentCount: 0 });
    expect(messages()).toEqual([BACK]);
  });

  it('owes the return after the session expired with changes waiting', () => {
    const { store, messages } = watched();
    store.setState({ status: 'signed-out', unsentCount: 2 });
    store.setState({ status: 'synced', unsentCount: 0 });
    expect(messages()).toEqual([BACK]);
  });

  it('stops listening when told to', () => {
    const { store, messages, stop } = watched();
    stop();
    store.setState({ status: 'error' });
    expect(messages()).toEqual([]);
  });
});
