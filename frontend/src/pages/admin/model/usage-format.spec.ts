import { describe, expect, it } from 'vitest';
import {
  countNoun,
  formatClock,
  formatCount,
  formatElapsed,
  formatMaybe,
  formatPeriodDate,
  formatSeconds,
  intervalHeading,
  intervalLabel,
  rateView,
  showsDistribution,
  zoneName,
} from './usage-format';

describe('the figures', () => {
  it('writes numbers the Argentine way and «—» for a missing one', () => {
    expect(formatCount(1500)).toBe('1.500');
    expect(formatCount(1.5)).toBe('1,5');
    expect(formatMaybe(null)).toBe('—');
    expect(countNoun(1, 'intento', 'intentos')).toBe('1 intento');
    expect(countNoun(3, 'intento', 'intentos')).toBe('3 intentos');
  });

  it('keeps the n of every rate and marks a sample under five', () => {
    expect(rateView(0, 0)).toEqual({ kind: 'none' });
    expect(rateView(2, 3)).toEqual({ kind: 'small', text: '2 de 3' });
    expect(rateView(4, 8)).toEqual({ kind: 'full', text: '4 de 8', value: 4, max: 8 });
    expect(rateView(1.5, 100, 3)).toEqual({ kind: 'small', text: '1,5 de 100' });
    expect(rateView(1, 100, 0)).toEqual({ kind: 'none' });
  });

  it('shows a distribution only from five answers on', () => {
    expect(showsDistribution(4)).toBe(false);
    expect(showsDistribution(5)).toBe(true);
  });

  it('writes the dates of a period without converting them', () => {
    expect(formatPeriodDate('2026-10-01')).toBe('1/10/2026');
    expect(intervalLabel('2026-10-12', 'day')).toBe('12/10');
    expect(intervalLabel('2026-10-12', 'week')).toBe('12/10');
    expect(intervalLabel('2026-10-01', 'month')).toBe('oct 2026');
    expect(intervalHeading('2026-10-12', 'day', '2026-10-31')).toBe('12/10/2026');
  });

  // 2026-10-12 is a Monday and 2026-11-29 a Sunday; C5 starts its weeks on Monday.
  it.each([
    ['week', '2026-10-12', '2026-10-31', 'Semana del 12/10 al 18/10/2026'],
    ['week', '2026-11-29', '2026-12-28', 'Semana del 29/11 al 29/11/2026'],
    ['week', '2026-12-28', '2026-12-30', 'Semana del 28/12 al 30/12/2026'],
    ['week', '2026-12-28', '2027-01-31', 'Semana del 28/12 al 3/1/2027'],
    ['month', '2026-10-01', '2026-10-31', 'octubre de 2026'],
    ['month', '2028-02-01', '2028-03-10', 'febrero de 2028'],
    ['month', '2026-11-29', '2026-12-28', 'noviembre de 2026, del 29/11 al 30/11'],
    ['month', '2026-12-01', '2026-12-28', 'diciembre de 2026, del 1/12 al 28/12'],
  ] as const)('says which days a %s from %s covers in a period up to %s', (by, start, to, text) => {
    expect(intervalHeading(start, by, to)).toBe(text);
  });

  it('writes durations, clock times and zones', () => {
    expect(formatSeconds(1500)).toBe('1,5 s');
    expect(formatSeconds(null)).toBe('—');
    expect(formatSeconds(0)).toBe('0 s');
    expect(formatSeconds(40)).toBe('menos de 0,1 s');
    expect(formatElapsed(45)).toBe('45 s');
    expect(formatElapsed(61)).toBe('1 min 1 s');
    expect(formatElapsed(120)).toBe('2 min');
    expect(formatElapsed(3900)).toBe('1 h 5 min');
    expect(formatClock('2026-10-07T15:00:00.000Z')).toMatch(/^\d{2}:\d{2}$/);
    expect(zoneName('America/Argentina/Buenos_Aires')).toBe('Buenos Aires');
    expect(zoneName('UTC')).toBe('UTC');
  });
});
