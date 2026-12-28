import type { ExerciseStats } from './usage-types';

export type ExerciseOrder = 'catalog' | 'least-solved' | 'most-failed' | 'most-help';

export const ORDER_OPTIONS: readonly { readonly value: ExerciseOrder; readonly label: string }[] = [
  { value: 'catalog', label: 'Orden del catálogo' },
  { value: 'least-solved', label: 'Menos resueltos primero' },
  { value: 'most-failed', label: 'Más intentos fallidos primero' },
  { value: 'most-help', label: 'Más ayuda primero' },
];

function solvedShare(exercise: ExerciseStats): number | null {
  if (exercise.studentsStarted === 0) return null;
  return (exercise.solved.server + exercise.solved.imported) / exercise.studentsStarted;
}

function helpShare(exercise: ExerciseStats): number | null {
  if (exercise.studentsStarted === 0) return null;
  return exercise.help.assisted / exercise.studentsStarted;
}

function hintShare({ help, studentsStarted }: ExerciseStats): number | null {
  if (studentsStarted === 0) return null;
  const asked = help.hintsRevealed.reduce(
    (sum, { hints, students }) => (hints > 0 ? sum + students : sum),
    0,
  );
  return asked / studentsStarted;
}

function failedAttempts({ attempts }: ExerciseStats): number {
  return attempts.failed + attempts.compileError + attempts.runtimeError + attempts.timeout;
}

function byShare(first: number | null, second: number | null, direction: 1 | -1): number {
  if (first === null && second === null) return 0;
  if (first === null) return 1;
  if (second === null) return -1;
  return (first - second) * direction;
}

const COMPARE: Readonly<
  Record<Exclude<ExerciseOrder, 'catalog'>, (a: ExerciseStats, b: ExerciseStats) => number>
> = {
  'least-solved': (a, b) => byShare(solvedShare(a), solvedShare(b), 1),
  'most-failed': (a, b) => failedAttempts(b) - failedAttempts(a),
  'most-help': (a, b) =>
    byShare(helpShare(a), helpShare(b), -1) || byShare(hintShare(a), hintShare(b), -1),
};

export function sortExercises(
  exercises: readonly ExerciseStats[],
  order: ExerciseOrder,
): ExerciseStats[] {
  if (order === 'catalog') return [...exercises];
  return [...exercises].sort(COMPARE[order]);
}
