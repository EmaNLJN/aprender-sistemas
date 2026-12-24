import { describe, expect, it } from 'vitest';
import { formatLongDate } from './format-long-date';

describe('formatLongDate', () => {
  it('writes the day, the month and the year in Spanish', () => {
    expect(formatLongDate('2026-10-07T15:00:00.000Z', 'America/Argentina/Buenos_Aires')).toBe(
      '7 de octubre de 2026',
    );
  });

  it('uses the day of the time zone it is given', () => {
    expect(formatLongDate('2026-10-08T01:30:00.000Z', 'America/Argentina/Buenos_Aires')).toBe(
      '7 de octubre de 2026',
    );
    expect(formatLongDate('2026-10-08T01:30:00.000Z', 'UTC')).toBe('8 de octubre de 2026');
  });
});
