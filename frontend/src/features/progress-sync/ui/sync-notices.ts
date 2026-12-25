import type { ProgressSyncState } from '../model/types';

export type NoticeKind = 'outdated' | 'signed-out' | 'epoch' | 'rejected' | 'clock';

export interface NoticeInput extends Pick<
  ProgressSyncState,
  'status' | 'epochChange' | 'rejectedCount' | 'clockSkewMs'
> {
  readonly clockDismissed: boolean;
}

const CLOCK_TOLERANCE_MS = 120_000;

export function activeNotices(input: NoticeInput): readonly NoticeKind[] {
  const { status, epochChange, rejectedCount, clockSkewMs, clockDismissed } = input;
  const notices: NoticeKind[] = [];
  if (status === 'outdated' || status === 'signed-out') notices.push(status);
  if (epochChange !== null && !epochChange.ownReset) notices.push('epoch');
  if (rejectedCount > 0) notices.push('rejected');
  const skewed = clockSkewMs !== null && Math.abs(clockSkewMs) > CLOCK_TOLERANCE_MS;
  if (skewed && !clockDismissed) notices.push('clock');
  return notices;
}
