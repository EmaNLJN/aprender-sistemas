import { Factory } from 'fishery';
import type { ProgressSyncState } from '../model/types';

export const syncStateFactory = Factory.define<ProgressSyncState>(() => ({
  status: 'synced',
  mode: 'browser',
  unsentCount: 0,
  lostOnUnload: 0,
  clockSkewMs: null,
  rejectedCount: 0,
  acknowledgedRejections: 0,
  acceptedCount: 0,
  accountMismatch: false,
  epochChange: null,
  importQuestion: null,
  lastImport: null,
  importNotice: null,
  busy: null,
}));
