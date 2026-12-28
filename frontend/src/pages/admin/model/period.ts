import { formatPeriodDate, zoneName } from './usage-format';
import { GRANULARITY_NOUNS } from './usage-labels';
import type { PeriodMeta } from './usage-types';

export const MAX_PERIOD_DAYS = 366;
export const BOTH_DATES = 'Elegí las dos fechas.';
export const FROM_AFTER_TO = 'La fecha de inicio tiene que ser anterior o igual a la de fin.';
export const TOO_LONG = 'El período puede tener hasta 366 días.';

export interface PeriodProblem {
  readonly field: 'from' | 'to';
  readonly message: string;
}

const DAY_MS = 86_400_000;

function dayNumber(date: string): number {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  return Date.UTC(year, month - 1, day) / DAY_MS;
}

export function checkPeriod(from: string, to: string): PeriodProblem | null {
  if (from === '') return { field: 'from', message: BOTH_DATES };
  if (to === '') return { field: 'to', message: BOTH_DATES };
  const days = dayNumber(to) - dayNumber(from) + 1;
  if (days < 1) return { field: 'from', message: FROM_AFTER_TO };
  if (days > MAX_PERIOD_DAYS) return { field: 'to', message: TOO_LONG };
  return null;
}

export function periodSentence(period: PeriodMeta, withGranularity: boolean): string {
  const range = `Del ${formatPeriodDate(period.from)} al ${formatPeriodDate(period.to)}`;
  const grouping = withGranularity ? `, por ${GRANULARITY_NOUNS[period.granularity]}` : '';
  return `${range}${grouping}, en la hora de ${zoneName(period.timezone)}.`;
}
