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

export function intervalLabel(start: string, granularity: Granularity): string {
  if (granularity === 'month') return monthOf(start);
  const { month, day } = partsOf(start);
  return `${day}/${month}`;
}

export function intervalHeading(start: string, granularity: Granularity): string {
  if (granularity === 'month') return monthOf(start);
  const date = formatPeriodDate(start);
  return granularity === 'week' ? `Semana del ${date}` : date;
}

export function formatSeconds(ms: number | null): string {
  return ms === null ? NO_DATA : `${formatCount(ms / 1000)} s`;
}

export function formatClock(iso: string): string {
  return CLOCK.format(new Date(iso));
}

export function zoneName(timezone: string): string {
  return (timezone.split('/').at(-1) ?? timezone).replaceAll('_', ' ');
}
