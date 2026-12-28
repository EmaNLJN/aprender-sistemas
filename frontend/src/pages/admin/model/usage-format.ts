import { formatLocalDateTime } from '../../../shared/lib/format-local-date-time';
import type { Granularity } from './usage-types';

export const SMALL_SAMPLE = 5;
export const NO_DATA = '—';

export type RateView =
  | { readonly kind: 'none' }
  | { readonly kind: 'small'; readonly text: string }
  | { readonly kind: 'full'; readonly text: string; readonly value: number; readonly max: number };

const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];
const NUMBERS = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 });
const CLOCK = new Intl.DateTimeFormat('es-AR', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

interface DateParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

function partsOf(date: string): DateParts {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  return { year, month, day };
}

function monthOf(date: string): string {
  const { year, month } = partsOf(date);
  return `${MONTHS[month - 1] ?? ''} de ${year}`;
}

export function formatCount(value: number): string {
  return NUMBERS.format(value);
}

export function formatMaybe(value: number | null): string {
  return value === null ? NO_DATA : formatCount(value);
}

export function formatInstant(value: string | null, missing: string = NO_DATA): string {
  return value === null ? missing : formatLocalDateTime(value);
}

export function yesNo(value: boolean | null): string {
  if (value === null) return NO_DATA;
  return value ? 'Sí' : 'No';
}

export function countNoun(count: number, singular: string, plural: string): string {
  return `${formatCount(count)} ${count === 1 ? singular : plural}`;
}

export function rateView(numerator: number, n: number, sample: number = n): RateView {
  if (n === 0 || sample === 0) return { kind: 'none' };
  const text = `${formatCount(numerator)} de ${formatCount(n)}`;
  if (sample < SMALL_SAMPLE) return { kind: 'small', text };
  return { kind: 'full', text, value: numerator, max: n };
}

export function showsDistribution(answered: number): boolean {
  return answered >= SMALL_SAMPLE;
}

export function formatPeriodDate(date: string): string {
  const { year, month, day } = partsOf(date);
  return `${day}/${month}/${year}`;
}

function dayAndMonth(date: string): string {
  const { month, day } = partsOf(date);
  return `${day}/${month}`;
}

export function intervalLabel(start: string, granularity: Granularity): string {
  if (granularity !== 'month') return dayAndMonth(start);
  const { year, month } = partsOf(start);
  return `${(MONTHS[month - 1] ?? '').slice(0, 3)} ${year}`;
}

// In UTC, so that no time zone moves the day.
function isoDate(year: number, month: number, day: number): string {
  return new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10);
}

function naturalEnd(start: string, granularity: 'week' | 'month'): string {
  const { year, month, day } = partsOf(start);
  if (granularity === 'month') return isoDate(year, month + 1, 0);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return isoDate(year, month, day + ((7 - weekday) % 7));
}

export function intervalHeading(start: string, granularity: Granularity, to: string): string {
  if (granularity === 'day') return formatPeriodDate(start);
  const last = naturalEnd(start, granularity);
  const end = to < last ? to : last;
  if (granularity === 'week') return `Semana del ${dayAndMonth(start)} al ${formatPeriodDate(end)}`;
  const whole = partsOf(start).day === 1 && end === last;
  const days = whole ? '' : `, del ${dayAndMonth(start)} al ${dayAndMonth(end)}`;
  return `${monthOf(start)}${days}`;
}

export function formatSeconds(ms: number | null): string {
  if (ms === null) return NO_DATA;
  if (ms > 0 && ms < 50) return 'menos de 0,1 s';
  return `${formatCount(ms / 1000)} s`;
}

export function formatElapsed(seconds: number): string {
  if (seconds < 60) return `${seconds} s`;
  const minutes = Math.floor(seconds / 60);
  const parts =
    minutes < 60
      ? [`${minutes} min`, `${seconds % 60} s`]
      : [`${Math.floor(minutes / 60)} h`, `${minutes % 60} min`];
  return parts.filter((part) => !part.startsWith('0 ')).join(' ');
}

export function formatClock(iso: string): string {
  return CLOCK.format(new Date(iso));
}

export function zoneName(timezone: string): string {
  return (timezone.split('/').at(-1) ?? timezone).replaceAll('_', ' ');
}
