import { describe, expect, it } from 'vitest';
import { NO_OPEN_CASES, afterResult, afterToggle } from './open-cases';

describe('the open cases of the review', () => {
  it('opens the cases that start failing', () => {
    expect(afterResult(NO_OPEN_CASES, ['t2'])).toEqual({ failing: ['t2'], open: ['t2'] });
  });

  it('leaves a case that still fails as the student left it', () => {
    const closed = afterToggle(afterResult(NO_OPEN_CASES, ['t2']), 't2', false);
    expect(afterResult(closed, ['t2'])).toEqual({ failing: ['t2'], open: [] });
  });

  it('closes a case that stops failing and keeps the one the student opened', () => {
    const opened = afterToggle(afterResult(NO_OPEN_CASES, ['t2']), 't1', true);
    expect(afterResult(opened, [])).toEqual({ failing: [], open: ['t1'] });
  });

  it('opens again a closed case that stopped failing and fails once more', () => {
    const closed = afterToggle(afterResult(NO_OPEN_CASES, ['t2']), 't2', false);
    expect(afterResult(afterResult(closed, []), ['t2']).open).toEqual(['t2']);
  });

  it('does not repeat a case that the student had opened before it failed', () => {
    const opened = afterToggle(NO_OPEN_CASES, 't2', true);
    expect(afterResult(opened, ['t2']).open).toEqual(['t2']);
  });

  it('returns the same object when nothing changes, so nothing is drawn again', () => {
    const failing = afterResult(NO_OPEN_CASES, ['t2']);
    expect(afterResult(failing, ['t2'])).toBe(failing);
    expect(afterToggle(failing, 't2', true)).toBe(failing);
  });
});
