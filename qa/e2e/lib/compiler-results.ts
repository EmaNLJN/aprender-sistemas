import type { Language } from './curriculum';

export interface ExerciseUnderTest {
  id: string;
  language: Language;
  testIds: readonly string[];
}

export const RUST_01: ExerciseUnderTest = {
  id: 'rust-01',
  language: 'rust',
  testIds: ['t1', 't2', 't3'],
};
export const RUST_02: ExerciseUnderTest = {
  id: 'rust-02',
  language: 'rust',
  testIds: ['t1', 't2', 't3'],
};
export const GO_113: ExerciseUnderTest = {
  id: 'go-113',
  language: 'go',
  testIds: ['t1', 't2', 't3'],
};

export type CompilerKind = 'passed' | 'failedTest' | 'compileError' | 'transportError';
export type CustomOutcome = 'PASS' | 'FAIL';
export type WaitingState =
  { readonly status: 'queued'; readonly position: number } | { readonly status: 'running' };

export interface RunIds {
  readonly runId: string;
  readonly attemptId: number;
}

export interface ServerRunBody {
  id: string;
  status: string;
  reason: string | null;
  queuePosition: number | null;
  exerciseId: string;
  language: string;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  phase: string | null;
  exitCode: number | null;
  compileMs: number | null;
  runMs: number | null;
  truncated: boolean | null;
  stdout: string | null;
  stderr: string | null;
  tests: { key: string; outcome: string }[];
  customTest: string | null;
  attemptId: number | null;
}

export const RUN_NONCE = '5e0c7a1b2d3f4e5a6b7c8d9e0f1a2b3c';
export const PREVIEW_MARKER = `__TALLER_TEST__${'0'.repeat(32)}:`;

const COMPILE_ERROR: Record<Language, string> = {
  rust: 'error[E0384]: cannot assign twice to immutable variable `nivel`\n',
  go: 'prog.go:12:2: declared and not used: x\n',
};

export function runIdOf(submission: number): string {
  return `0199f4a2-0000-7000-8000-${String(submission).padStart(12, '0')}`;
}

function emptyRun(exercise: ExerciseUnderTest, ids: RunIds): ServerRunBody {
  return {
    id: ids.runId,
    status: 'queued',
    reason: null,
    queuePosition: null,
    exerciseId: exercise.id,
    language: exercise.language,
    createdAt: '2026-10-06T12:00:00.000Z',
    startedAt: null,
    finishedAt: null,
    phase: null,
    exitCode: null,
    compileMs: null,
    runMs: null,
    truncated: null,
    stdout: null,
    stderr: null,
    tests: [],
    customTest: null,
    attemptId: null,
  };
}

export function waitingRun(
  exercise: ExerciseUnderTest,
  state: WaitingState,
  ids: RunIds,
): ServerRunBody {
  const run = emptyRun(exercise, ids);
  if (state.status === 'queued') return { ...run, queuePosition: state.position };
  return { ...run, status: 'running', startedAt: '2026-10-06T12:00:00.500Z' };
}

function finishedBase(exercise: ExerciseUnderTest, ids: RunIds): ServerRunBody {
  return {
    ...emptyRun(exercise, ids),
    startedAt: '2026-10-06T12:00:00.500Z',
    finishedAt: '2026-10-06T12:00:01.200Z',
    truncated: false,
    stdout: '',
    stderr: '',
    attemptId: ids.attemptId,
  };
}

function customOutcomeOf(custom: CustomOutcome | undefined): string | null {
  if (custom === undefined) return null;
  return custom === 'PASS' ? 'pass' : 'fail';
}

function evidence(
  exercise: ExerciseUnderTest,
  failing: readonly string[],
  custom?: CustomOutcome,
): string {
  const markers = exercise.testIds.map(
    (id) => `__TALLER_TEST__${RUN_NONCE}:${id}:${failing.includes(id) ? 'FAIL' : 'PASS'}\n`,
  );
  if (custom !== undefined) markers.push(`__TALLER_TEST__${RUN_NONCE}:custom:${custom}\n`);
  return `${markers.join('')}__TALLER_END__${RUN_NONCE}:${markers.length}\n`;
}

export function finishedRun(
  exercise: ExerciseUnderTest,
  kind: Exclude<CompilerKind, 'transportError'>,
  ids: RunIds,
  custom?: CustomOutcome,
): ServerRunBody {
  const base = finishedBase(exercise, ids);
  if (kind === 'compileError')
    return {
      ...base,
      status: 'compile_error',
      phase: 'compile',
      exitCode: 1,
      compileMs: 300,
      stderr: COMPILE_ERROR[exercise.language],
    };
  const failing = kind === 'failedTest' ? ['t2'] : [];
  return {
    ...base,
    status: kind === 'passed' ? 'passed' : 'failed',
    phase: 'run',
    exitCode: 0,
    compileMs: 300,
    runMs: 20,
    stdout: evidence(exercise, failing, custom),
    tests: exercise.testIds.map((key) => ({
      key,
      outcome: failing.includes(key) ? 'fail' : 'pass',
    })),
    customTest: customOutcomeOf(custom),
  };
}

export function canceledRun(exercise: ExerciseUnderTest, ids: RunIds): ServerRunBody {
  return { ...finishedBase(exercise, ids), status: 'canceled' };
}

export const PLAYGROUND_ENDPOINT: Record<Language, string> = {
  rust: 'https://play.rust-lang.org/execute',
  go: 'https://play.golang.org/compile',
};
