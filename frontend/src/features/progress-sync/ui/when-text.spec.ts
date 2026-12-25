import { describe, expect, it } from 'vitest';
import { whenText } from './when-text';

const BUENOS_AIRES = 'America/Argentina/Buenos_Aires';
const NOW = new Date('2026-10-29T03:15:00Z');

describe('whenText', () => {
  it.each([
    ['2026-10-29T03:05:00Z', 'hoy a las 0:05'],
    ['2026-10-29T02:30:00Z', 'ayer a las 23:30'],
    ['2026-10-28T04:05:00Z', 'ayer a la 1:05'],
    ['2026-10-03T17:32:00Z', 'el 3 de octubre a las 14:32'],
    ['2026-01-01T02:59:00Z', 'el 31 de diciembre de 2025 a las 23:59'],
  ])('writes %s by the local calendar as «%s»', (resetAt, expected) => {
    expect(whenText(resetAt, NOW, BUENOS_AIRES)).toBe(expected);
  });

  it('has nothing to write without a date', () => {
    expect(whenText(null, NOW, BUENOS_AIRES)).toBe('');
  });
});
