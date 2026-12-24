import { vi } from 'vitest';
import { createStore } from 'zustand/vanilla';
import type { ProgressSync, ProgressSyncState } from '../../../features/progress-sync';
import { syncStateFactory } from '../../../features/progress-sync/ui/sync-state.factory';

export const BOOTED_STATE: ProgressSyncState = syncStateFactory.build();

export function fakeProgressSync(state: Partial<ProgressSyncState> = {}) {
  const store = createStore<ProgressSyncState>(() => ({ ...BOOTED_STATE, ...state }));
  const answerImport = vi.fn<(yes: boolean) => Promise<void>>(async () => undefined);
  const sync: ProgressSync = {
    state: store,
    flushNow: vi.fn(async () => ({ kind: 'sent' as const })),
    afterSignOut: vi.fn(),
    downloadUnsent: vi.fn(() => null),
    downloadEpochCopy: vi.fn(() => null),
    discardEpochCopy: vi.fn(),
    dismissEpochChange: vi.fn(),
    acknowledgeRejected: vi.fn(),
    answerImport,
    enterSharedMode: vi.fn(async () => undefined),
    leaveSharedMode: vi.fn(),
    exerciseSummary: vi.fn(() => null),
  };
  return { sync, store, answerImport };
}
