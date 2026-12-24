import type { ProgressSyncState } from './types';

export type LossReason = 'rejected' | 'erased';

export interface Loss {
  readonly reason: LossReason;
  readonly count: number;
}

export type LossMarks = Pick<ProgressSyncState, 'rejectedCount' | 'epochChange' | 'unsentCount'>;

// What the queue no longer holds and the account never got: a refusal and an erasure elsewhere empty
// it as a send does.
export function lostSince(before: LossMarks, now: LossMarks): Loss | null {
  const rejected = now.rejectedCount - before.rejectedCount;
  if (rejected > 0) return { reason: 'rejected', count: rejected };
  const erasure = now.epochChange;
  if (erasure === null || erasure === before.epochChange || erasure.ownReset) return null;
  const count = erasure.copy?.count ?? before.unsentCount;
  return count > 0 ? { reason: 'erased', count } : null;
}
