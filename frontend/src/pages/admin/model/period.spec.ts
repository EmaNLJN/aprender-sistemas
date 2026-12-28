import { describe, expect, it } from 'vitest';
import { BOTH_DATES, FROM_AFTER_TO, TOO_LONG, checkPeriod, periodSentence } from './period';

const OCTOBER = {
  from: '2026-10-01',
  to: '2026-10-07',
  granularity: 'week',
  timezone: 'America/Argentina/Buenos_Aires',
} as const;

describe('the period', () => {
  it('asks for both dates on the field that is missing', () => {
    expect(checkPeriod('', '2026-10-07')).toEqual({ field: 'from', message: BOTH_DATES });
    expect(checkPeriod('2026-10-01', '')).toEqual({ field: 'to', message: BOTH_DATES });
  });

  it('rejects a start after the end and accepts a single day', () => {
    expect(checkPeriod('2026-10-08', '2026-10-07')).toEqual({
      field: 'from',
      message: FROM_AFTER_TO,
    });
    expect(checkPeriod('2026-10-01', '2026-10-01')).toBeNull();
  });

  it('accepts 366 days and puts the 367th on the end date', () => {
    expect(checkPeriod('2025-10-20', '2026-10-20')).toBeNull();
    expect(checkPeriod('2025-10-19', '2026-10-20')).toEqual({ field: 'to', message: TOO_LONG });
  });

  it('says the period with its dates as they came and the zone of the workshop', () => {
    expect(periodSentence(OCTOBER, true)).toBe(
      'Del 1/10/2026 al 7/10/2026, por semana, en la hora de Buenos Aires.',
    );
    expect(periodSentence(OCTOBER, false)).toBe(
      'Del 1/10/2026 al 7/10/2026, en la hora de Buenos Aires.',
    );
  });
});
