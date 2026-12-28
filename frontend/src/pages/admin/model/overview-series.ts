import type { BarChart, BarTone } from './bar-chart';
import { countNoun, formatCount, intervalHeading, intervalLabel } from './usage-format';
import { OUTCOME_KEYS, OUTCOME_LABELS, type OutcomeKey } from './usage-labels';
import type { Granularity, OutcomeCounts, PeriodMeta, SeriesPoint } from './usage-types';

export const ATTEMPTS_TITLE = 'Intentos por resultado';
export const STUDENTS_TITLE = 'Alumnos que ejecutaron';

export const OUTCOME_TONES: Readonly<Record<OutcomeKey, BarTone>> = {
  passed: 'passed',
  failed: 'failed',
  compileError: 'compile',
  runtimeError: 'runtime',
  timeout: 'timeout',
};

export type ShownIntervals = Pick<PeriodMeta, 'granularity' | 'to'>;

const TIED: Readonly<Record<Granularity, string>> = {
  day: 'días',
  week: 'semanas',
  month: 'meses',
};

function busiest(start: string, { granularity, to }: ShownIntervals): string {
  switch (granularity) {
    case 'day':
      return `el día con más fue el ${intervalLabel(start, granularity)}`;
    case 'week':
      return `la semana con más fue la del ${intervalLabel(start, granularity)}`;
    case 'month':
      return `el mes con más fue ${intervalHeading(start, granularity, to)}`;
  }
}

function attemptsOf(counts: OutcomeCounts): number {
  return OUTCOME_KEYS.reduce((sum, key) => sum + counts[key], 0);
}

function labelsOf(series: readonly SeriesPoint[], granularity: Granularity): string[] {
  return series.map((point) => intervalLabel(point.start, granularity));
}

export function attemptsChart(series: readonly SeriesPoint[], granularity: Granularity): BarChart {
  return {
    title: ATTEMPTS_TITLE,
    labels: labelsOf(series, granularity),
    series: OUTCOME_KEYS.map((key) => ({
      label: OUTCOME_LABELS[key],
      tone: OUTCOME_TONES[key],
      values: series.map((point) => point.attempts[key]),
    })),
  };
}

export function studentsChart(series: readonly SeriesPoint[], granularity: Granularity): BarChart {
  return {
    title: STUDENTS_TITLE,
    labels: labelsOf(series, granularity),
    series: [
      {
        label: STUDENTS_TITLE,
        tone: 'neutral',
        values: series.map((point) => point.studentsWhoRan),
      },
    ],
  };
}

export function peakSentence(
  starts: readonly string[],
  values: readonly number[],
  shown: ShownIntervals,
): string | null {
  const peak = Math.max(0, ...values);
  if (peak === 0) return null;
  const [first = '', ...others] = starts.filter((_, index) => values[index] === peak);
  if (others.length > 0) {
    const times = `${others.length + 1} ${TIED[shown.granularity]}`;
    return `el máximo, ${formatCount(peak)}, se repitió en ${times}`;
  }
  return `${busiest(first, shown)}, con ${formatCount(peak)}`;
}

export function attemptsSummary(series: readonly SeriesPoint[], shown: ShownIntervals): string {
  const values = series.map((point) => attemptsOf(point.attempts));
  const starts = series.map((point) => point.start);
  const peak = peakSentence(starts, values, shown);
  if (peak === null) return 'En el período no hubo intentos.';
  const total = values.reduce((sum, value) => sum + value, 0);
  return `En el período hubo ${countNoun(total, 'intento', 'intentos')}; ${peak}.`;
}

export function studentsSummary(
  series: readonly SeriesPoint[],
  total: number,
  shown: ShownIntervals,
): string {
  const values = series.map((point) => point.studentsWhoRan);
  const starts = series.map((point) => point.start);
  const peak = peakSentence(starts, values, shown);
  if (peak === null || total === 0) return 'En el período nadie ejecutó código.';
  const verb = total === 1 ? 'ejecutó' : 'ejecutaron';
  return `En el período ${verb} ${countNoun(total, 'alumno', 'alumnos')}; ${peak}.`;
}
