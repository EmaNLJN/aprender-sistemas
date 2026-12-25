import { vi } from 'vitest';
import { createStore } from 'zustand/vanilla';
import type { ProgressSync, ProgressSyncState, UnsentFile } from '../model/types';
import { syncStateFactory } from './sync-state.factory';

export const COPY_FILE: UnsentFile = { fileName: 'taller-cambios-sin-enviar.json', text: '{}' };

// The part of the engine the notices use: each action leaves the state as D1c does.
export function fakeSync(initial: Partial<ProgressSyncState> = {}) {
  const store = createStore<ProgressSyncState>(() => syncStateFactory.build(initial));
  const sync = {
    state: store,
    downloadUnsent: vi.fn(() => COPY_FILE),
    downloadEpochCopy: vi.fn(() => COPY_FILE),
    discardEpochCopy: vi.fn(() => {
      const { epochChange } = store.getState();
      if (epochChange !== null) store.setState({ epochChange: { ...epochChange, copy: null } });
    }),
    dismissEpochChange: vi.fn(() => store.setState({ epochChange: null })),
    acknowledgeRejected: vi.fn(() =>
      store.setState({ acknowledgedRejections: store.getState().rejectedCount }),
    ),
  };
  return { ...sync, asSync: sync as unknown as ProgressSync };
}
