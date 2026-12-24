import { describe, expect, it } from 'vitest';
import { lostSince, type LossMarks } from './lost-since';
import type { EpochChange } from './types';

const BEFORE: LossMarks = { rejectedCount: 1, epochChange: null, unsentCount: 3 };

function erasure(overrides: Partial<EpochChange> = {}): EpochChange {
  return { resetAt: null, ownReset: false, copy: null, ...overrides };
}

describe('what was lost since a moment', () => {
  it('is nothing when the queue only left', () => {
    expect(lostSince(BEFORE, { ...BEFORE, unsentCount: 0 })).toBeNull();
  });

  it('is what the server refused since then', () => {
    expect(lostSince(BEFORE, { ...BEFORE, rejectedCount: 3 })).toEqual({
      reason: 'rejected',
      count: 2,
    });
  });

  it('is what the copy of another erasure holds', () => {
    const epochChange = erasure({ copy: { count: 5, persisted: false } });

    expect(lostSince(BEFORE, { ...BEFORE, epochChange })).toEqual({ reason: 'erased', count: 5 });
  });

  it('is what was waiting when the erasure kept no copy', () => {
    expect(lostSince(BEFORE, { ...BEFORE, epochChange: erasure() })).toEqual({
      reason: 'erased',
      count: 3,
    });
  });

  it('is nothing when the erasure was its own', () => {
    expect(lostSince(BEFORE, { ...BEFORE, epochChange: erasure({ ownReset: true }) })).toBeNull();
  });

  it('is nothing when the erasure was already there', () => {
    const told = { ...BEFORE, epochChange: erasure() };

    expect(lostSince(told, { ...told })).toBeNull();
  });

  it('is nothing when an erasure found nothing waiting', () => {
    const idle = { ...BEFORE, unsentCount: 0 };

    expect(lostSince(idle, { ...idle, epochChange: erasure() })).toBeNull();
  });
});
