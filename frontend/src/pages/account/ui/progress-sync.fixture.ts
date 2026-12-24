import { vi } from 'vitest';
import { createStore } from 'zustand/vanilla';
import type { ProgressSync, ProgressSyncState } from '../../../features/progress-sync';

export const BOOTED_STATE: ProgressSyncState = {
  status: 'synced',
  mode: 'browser',
  unsentCount: 0,
  lostOnUnload: 0,
  clockSkewMs: null,
  rejectedCount: 0,
  accountMismatch: null,
  epochChange: null,
  importQuestion: null,
  lastImport: null,
  importNotice: null,
  busy: null,
};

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
