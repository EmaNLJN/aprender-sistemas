import { formatLocalDateTime } from '../../../shared/lib/format-local-date-time';
import type { BarChart } from './bar-chart';
import { peakSentence, type ShownIntervals } from './overview-series';
import { NO_DATA, countNoun, intervalLabel } from './usage-format';
import type {
  ActivityPoint,
  ExerciseProgressRow,
  Granularity,
  QuotaUse,
  StudentProgress,
} from './usage-types';

export type GridFilter = 'all' | 'unsolved';

export interface QuotaRow {
  readonly label: string;
  readonly used: number;
  readonly limit: number;
}

const MINUTE_MS = 60_000;

export function resetSentence(progress: StudentProgress): string {
  const resets = progress.epoch - 1;
  if (resets < 1) return 'Nunca hizo «Borrar todo».';
  const times = countNoun(resets, 'vez', 'veces');
  if (progress.resetAt === null) return `Hizo «Borrar todo» ${times}.`;
  return `Hizo «Borrar todo» ${times}; la última, el ${formatLocalDateTime(progress.resetAt)}.`;
}

export function predictionText(answered: boolean, correct: boolean): string {
  if (!answered) return 'No respondió';
  return correct ? 'Respondió y acertó' : 'Respondió y no acertó';
}

export function visibleRows(
  rows: readonly ExerciseProgressRow[],
  filter: GridFilter,
): ExerciseProgressRow[] {
  if (filter === 'all') return [...rows];
  return rows.filter((row) => row.state !== 'solved');
}

export function quotaRows(quota: QuotaUse): QuotaRow[] {
  return [
    { label: 'Ejecuciones activas', used: quota.active, limit: quota.limits.active },
    {
      label: 'Aceptadas en el último minuto',
      used: quota.lastMinute,
      limit: quota.limits.perMinute,
    },
    { label: 'Aceptadas en las últimas 24 horas', used: quota.lastDay, limit: quota.limits.perDay },
    {
      label: 'Minutos de sandbox',
      used: Math.round((quota.sandboxMs / MINUTE_MS) * 10) / 10,
      limit: quota.limits.sandboxMinutes,
    },
  ];
}

export function activityChart(
  activity: readonly ActivityPoint[],
  granularity: Granularity,
): BarChart {
  return {
    title: 'Actividad',
    labels: activity.map((point) => intervalLabel(point.start, granularity)),
    series: [
      { label: 'Intentos', tone: 'neutral', values: activity.map((point) => point.attempts) },
    ],
  };
}

export function activitySummary(activity: readonly ActivityPoint[], shown: ShownIntervals): string {
  const values = activity.map((point) => point.attempts);
  const peak = peakSentence(
    activity.map((point) => point.start),
    values,
    shown,
  );
  if (peak === null) return 'En el período no hubo intentos.';
  const total = values.reduce((sum, value) => sum + value, 0);
  return `En el período hubo ${countNoun(total, 'intento', 'intentos')}; ${peak}.`;
}

export function helpText(row: ExerciseProgressRow): string {
  const parts = [
    row.assisted ? 'Asistido' : '',
    row.solutionSeen ? 'Vio la solución' : '',
    row.hintsRevealed === null || row.hintsRevealed === 0
      ? ''
      : countNoun(row.hintsRevealed, 'pista', 'pistas'),
  ].filter((part) => part !== '');
  return parts.length === 0 ? NO_DATA : parts.join(' · ');
}

export function solvedText(row: ExerciseProgressRow): string {
  if (row.solvedAt === null) return NO_DATA;
  const where = row.serverSolvedAt === null ? 'importado' : 'en el servidor';
  return `${formatLocalDateTime(row.solvedAt)} · ${where}`;
}
