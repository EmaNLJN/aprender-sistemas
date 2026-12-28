import { Factory } from 'fishery';

export interface OutcomeBody {
  passed: number;
  failed: number;
  compileError: number;
  runtimeError: number;
  timeout: number;
}

export interface OperationBody {
  infraError: number;
  canceled: number;
}

export interface SplitBody {
  server: number;
  imported: number;
}

export interface IntervalBody {
  attempts: OutcomeBody;
  operations: OperationBody;
  importedAttempts: number;
  firstSolves: SplitBody;
  newStudents: number;
  imports: number;
  studentsWhoRan: number;
}

export interface PointBody extends IntervalBody {
  start: string;
}

export interface PeriodBody {
  from: string;
  to: string;
  granularity: 'day' | 'week' | 'month';
  timezone: string;
}

export interface StatsBody<T> {
  data: T;
  meta: { generatedAt: string; period: PeriodBody };
}

export interface AccountCountBody {
  role: string;
  status: string;
  count: number;
}

export interface OverviewBody {
  accounts: AccountCountBody[];
  activeStudents: { lastDay: number; lastWeek: number; lastMonth: number; never: number };
  invitations: { pending: number; expired: number; pendingAdmin: number };
  resetStudents: number;
  totals: IntervalBody;
  series: PointBody[];
}

export interface SpreadBody {
  answered: number;
  options: { option: number; students: number }[];
}

export interface PredictionBody extends SpreadBody {
  correct: number;
}

export interface CheckpointBody extends SpreadBody {
  passed: number;
}

export interface QuizBody extends SpreadBody {
  stepId: string;
}

export interface CatalogBody {
  catalog: string;
  language: string;
  level: string | null;
  activeExercises: number;
  studentsStarted: number;
  studentsSolved: number;
  solvedMedian: number | null;
}

export interface ExerciseBody {
  exerciseId: string;
  catalog: string;
  language: string;
  level: string | null;
  retired: boolean;
  studentsStarted: number;
  solved: SplitBody;
  attempts: OutcomeBody;
  operations: OperationBody;
  importedAttempts: number;
  attemptsMedian: { solved: number | null; unsolved: number | null };
  help: {
    assisted: number;
    solutionSeen: number;
    hintsRevealed: { hints: number; students: number }[];
  };
  prediction: PredictionBody;
  confidence: { again: number; practice: number; confident: number };
  tests: { testKey: string; verdicts: number; fail: number; missing: number }[];
}

export interface WorldBody {
  worldId: string;
  language: string;
  level: string | null;
  retired: boolean;
  exercises: number;
  solvedRows: number;
  studentsWithSeals: number;
  checkpoint: CheckpointBody;
}

export interface WorkshopBody {
  workshopId: string;
  language: string;
  level: string | null;
  retired: boolean;
  studentsStarted: number;
  codeSealed: number;
  prediction: PredictionBody;
  stepsMarkedMedian: number | null;
  objectivesObservedMedian: number | null;
}

export interface CurriculumBody {
  catalogs: CatalogBody[];
  exercises: ExerciseBody[];
  worlds: WorldBody[];
  workshops: WorkshopBody[];
  route: { marks: { kind: string; itemKey: string; students: number }[]; quiz: QuizBody[] };
}

export interface QueueBody {
  data: {
    now: {
      queued: number;
      running: number;
      oldestQueuedSeconds: number | null;
      maxWaiting: number;
      slots: number;
    };
    lastDay: {
      finished: number;
      waitMs: { p50: number | null; p95: number | null };
      durationMs: { p50: number | null; p95: number | null };
      infraErrors: { reason: string | null; runs: number }[];
    };
  };
  meta: { generatedAt: string };
}

export interface RunBody {
  id: string;
  account: { id: number; name: string };
  exerciseId: string;
  language: string;
  status: string;
  reason: string | null;
  executorPhase: string | null;
  exitCode: number | null;
  truncated: boolean | null;
  compileMs: number | null;
  runMs: number | null;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  cancelRequested: boolean;
}

export interface RunsBody {
  data: RunBody[];
  meta: { nextCursor: string | null; retentionDays: number };
}

const NO_OUTCOMES: OutcomeBody = {
  passed: 0,
  failed: 0,
  compileError: 0,
  runtimeError: 0,
  timeout: 0,
};
const ROLES = ['admin', 'student'];
const STATUSES = ['active', 'disabled', 'deleting'];

export const intervalFactory = Factory.define<IntervalBody>(() => ({
  attempts: { ...NO_OUTCOMES },
  operations: { infraError: 0, canceled: 0 },
  importedAttempts: 0,
  firstSolves: { server: 0, imported: 0 },
  newStudents: 0,
  imports: 0,
  studentsWhoRan: 0,
}));

export const pointFactory = Factory.define<PointBody>(() => ({
  start: '2026-10-01',
  ...intervalFactory.build(),
}));

export const periodFactory = Factory.define<PeriodBody>(() => ({
  from: '2026-10-01',
  to: '2026-10-07',
  granularity: 'day',
  timezone: 'America/Argentina/Buenos_Aires',
}));

export const overviewFactory = Factory.define<OverviewBody>(() => ({
  accounts: ROLES.flatMap((role) => STATUSES.map((status) => ({ role, status, count: 0 }))),
  activeStudents: { lastDay: 0, lastWeek: 0, lastMonth: 0, never: 0 },
  invitations: { pending: 0, expired: 0, pendingAdmin: 0 },
  resetStudents: 0,
  totals: intervalFactory.build(),
  series: [],
}));

export const exerciseFactory = Factory.define<ExerciseBody>(() => ({
  exerciseId: 'rust-01',
  catalog: 'lab',
  language: 'rust',
  level: null,
  retired: false,
  studentsStarted: 0,
  solved: { server: 0, imported: 0 },
  attempts: { ...NO_OUTCOMES },
  operations: { infraError: 0, canceled: 0 },
  importedAttempts: 0,
  attemptsMedian: { solved: null, unsolved: null },
  help: { assisted: 0, solutionSeen: 0, hintsRevealed: [] },
  prediction: { answered: 0, correct: 0, options: [] },
  confidence: { again: 0, practice: 0, confident: 0 },
  tests: [],
}));

export const catalogFactory = Factory.define<CatalogBody>(() => ({
  catalog: 'lab',
  language: 'rust',
  level: null,
  activeExercises: 0,
  studentsStarted: 0,
  studentsSolved: 0,
  solvedMedian: null,
}));

export const worldFactory = Factory.define<WorldBody>(() => ({
  worldId: 'rust-world-1',
  language: 'rust',
  level: 'beginner',
  retired: false,
  exercises: 0,
  solvedRows: 0,
  studentsWithSeals: 0,
  checkpoint: { answered: 0, passed: 0, options: [] },
}));

export const workshopFactory = Factory.define<WorkshopBody>(() => ({
  workshopId: 'cache',
  language: 'rust',
  level: null,
  retired: false,
  studentsStarted: 0,
  codeSealed: 0,
  prediction: { answered: 0, correct: 0, options: [] },
  stepsMarkedMedian: null,
  objectivesObservedMedian: null,
}));

export const curriculumFactory = Factory.define<CurriculumBody>(() => ({
  catalogs: [],
  exercises: [],
  worlds: [],
  workshops: [],
  route: { marks: [], quiz: [] },
}));

export const queueFactory = Factory.define<QueueBody>(() => ({
  data: {
    now: { queued: 0, running: 0, oldestQueuedSeconds: null, maxWaiting: 32, slots: 4 },
    lastDay: {
      finished: 0,
      waitMs: { p50: null, p95: null },
      durationMs: { p50: null, p95: null },
      infraErrors: [],
    },
  },
  meta: { generatedAt: '2026-10-07T15:00:00.000Z' },
}));

export const runFactory = Factory.define<RunBody>(() => ({
  id: '019a0000-0000-7000-8000-000000000001',
  account: { id: 5, name: 'Caro Díaz' },
  exerciseId: 'rust-01',
  language: 'rust',
  status: 'passed',
  reason: null,
  executorPhase: 'run',
  exitCode: 0,
  truncated: false,
  compileMs: 1200,
  runMs: 300,
  createdAt: '2026-10-07T14:00:00.000Z',
  startedAt: '2026-10-07T14:00:01.500Z',
  finishedAt: '2026-10-07T14:00:03.000Z',
  cancelRequested: false,
}));

export function statsBody<T>(data: T, period: Partial<PeriodBody> = {}): StatsBody<T> {
  return {
    data,
    meta: { generatedAt: '2026-10-07T15:00:00.000Z', period: periodFactory.build(period) },
  };
}

export function runsBody(runs: RunBody[], nextCursor: string | null = null): RunsBody {
  return { data: runs, meta: { nextCursor, retentionDays: 14 } };
}
