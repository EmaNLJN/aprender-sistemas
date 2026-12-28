import { formatLocalDateTime } from '../../../shared/lib/format-local-date-time';
import type { BarChart } from './bar-chart';
import { peakSentence, type ShownIntervals } from './overview-series';
import { NO_DATA, countNoun, intervalLabel, formatCount } from './usage-format';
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
  readonly text: string;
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

function quotaRow(label: string, used: number, limit: number): QuotaRow {
  return { label, used, limit, text: `${formatCount(used)} de ${formatCount(limit)}` };
}

// Rounded down: «30 de 30» would say that the account has none left.
function sandboxRow(sandboxMs: number, limit: number): QuotaRow {
  const row = quotaRow('Minutos de sandbox', Math.floor((sandboxMs / MINUTE_MS) * 10) / 10, limit);
  if (sandboxMs === 0 || row.used > 0) return row;
  return { ...row, text: `menos de 0,1 de ${formatCount(limit)}` };
}

export function quotaRows({
  active,
  lastMinute,
  lastDay,
  sandboxMs,
  limits,
}: QuotaUse): QuotaRow[] {
  return [
    quotaRow('Ejecuciones activas', active, limits.active),
    quotaRow('Aceptadas en el último minuto', lastMinute, limits.perMinute),
    quotaRow('Aceptadas en las últimas 24 horas', lastDay, limits.perDay),
    sandboxRow(sandboxMs, limits.sandboxMinutes),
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
  if (row.serverSolvedAt === null) return `${formatLocalDateTime(row.solvedAt)} · importado`;
  return `${formatLocalDateTime(row.serverSolvedAt)} · en el servidor`;
}
