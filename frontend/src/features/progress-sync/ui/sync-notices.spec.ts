import { describe, expect, it } from 'vitest';
import { activeNotices } from './sync-notices';
import { syncStateFactory } from './sync-state.factory';

const ERASED = { resetAt: null, ownReset: false, copy: null };
const EVERYTHING = syncStateFactory.build({
  status: 'outdated',
  rejectedCount: 2,
  clockSkewMs: 150_000,
  epochChange: ERASED,
});

describe('activeNotices', () => {
  it('has nothing to say about an account that is up to date', () => {
    expect(activeNotices({ ...syncStateFactory.build(), clockDismissed: false })).toEqual([]);
  });

  it.each(['outdated', 'signed-out'] as const)('puts «%s» before the rest', (status) => {
    expect(activeNotices({ ...EVERYTHING, status, clockDismissed: false })).toEqual([
      status,
      'epoch',
      'rejected',
      'clock',
    ]);
  });

  it.each([
    [2, 2, []],
    [3, 2, ['rejected']],
  ])('of %s refusals with %s acknowledged says %s', (rejectedCount, acknowledged, notices) => {
    const state = syncStateFactory.build({ rejectedCount, acknowledgedRejections: acknowledged });
    expect(activeNotices({ ...state, clockDismissed: false })).toEqual(notices);
  });

  it('says nothing about an erasure of this tab, nor about a clock already understood', () => {
    const state = syncStateFactory.build({
      clockSkewMs: 150_000,
      epochChange: { ...ERASED, ownReset: true },
    });
    expect(activeNotices({ ...state, clockDismissed: true })).toEqual([]);
  });

  it.each([null, 0, 60_000, 120_000, -120_000])('does not warn of a skew of %s', (clockSkewMs) => {
    const state = syncStateFactory.build({ clockSkewMs });
    expect(activeNotices({ ...state, clockDismissed: false })).toEqual([]);
  });

  it.each([120_001, 150_000, -150_000])('warns of a skew of %s', (clockSkewMs) => {
    const state = syncStateFactory.build({ clockSkewMs });
    expect(activeNotices({ ...state, clockDismissed: false })).toEqual(['clock']);
  });
});
