import { describe, expect, it } from 'vitest';
import { pollDelayMs, pollRetryDelayMs, turnDelayMs } from './run-schedule';

describe('the schedule of the lab (ADR 0005 §3, A4 FR-004 and FR-010)', () => {
  it('waits from 0.3 s to 2 s between polls and stays at 2 s', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 20].map(pollDelayMs)).toEqual([
      300, 450, 675, 1013, 1519, 2000, 2000, 2000,
    ]);
  });

  it('waits its turn at least the Retry-After, growing, plus up to one second of chance', () => {
    expect(turnDelayMs(3, 0, () => 0)).toBe(3000);
    expect(turnDelayMs(3, 1, () => 0)).toBe(4500);
    expect(turnDelayMs(3, 2, () => 0)).toBe(6750);
    expect(turnDelayMs(3, 0, () => 0.5)).toBe(3500);
    expect(turnDelayMs(10, 0, () => 0.999)).toBe(10999);
  });

  it('waits the Retry-After of a poll, never less than its own wait nor more than 10 s', () => {
    expect(pollRetryDelayMs(1, 5)).toBe(5000);
    expect(pollRetryDelayMs(1, 0)).toBe(450);
    expect(pollRetryDelayMs(6, 1)).toBe(2000);
    expect(pollRetryDelayMs(1, 3600)).toBe(10_000);
    expect(pollRetryDelayMs(2, null)).toBe(675);
  });

  it('never waits its turn less than one second', () => {
    expect(turnDelayMs(0, 0, () => 0)).toBe(1000);
    expect(turnDelayMs(0, 1, () => 0)).toBe(1500);
  });
});
