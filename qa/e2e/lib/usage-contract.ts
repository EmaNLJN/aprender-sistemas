import { ANA_ROW, adminUser } from './admin-contract';
import { curriculumIds } from './curriculum';

export interface PeriodJson {
  from: string;
  to: string;
  granularity: 'day' | 'week' | 'month';
  timezone: string;
}

export interface StatsJson<T> {
  data: T;
  meta: { generatedAt: string; period: PeriodJson };
}

interface OutcomeJson {
  passed: number;
  failed: number;
  compileError: number;
  runtimeError: number;
  timeout: number;
}

interface IntervalJson {
  attempts: OutcomeJson;
  operations: { infraError: number; canceled: number };
  importedAttempts: number;
  firstSolves: { server: number; imported: number };
  newStudents: number;
  imports: number;
  studentsWhoRan: number;
}

interface PointJson extends IntervalJson {
  start: string;
}

export interface OverviewJson {
  accounts: { role: string; status: string; count: number }[];
  activeStudents: { lastDay: number; lastWeek: number; lastMonth: number; never: number };
  invitations: { pending: number; expired: number; pendingAdmin: number };
  resetStudents: number;
  totals: IntervalJson;
  series: PointJson[];
}

interface SpreadJson {
  answered: number;
  options: { option: number; students: number }[];
}

interface ExerciseJson {
  exerciseId: string;
  catalog: string;
  language: string;
  level: string | null;
  retired: boolean;
  studentsStarted: number;
  solved: { server: number; imported: number };
  attempts: OutcomeJson;
  operations: { infraError: number; canceled: number };
  importedAttempts: number;
  attemptsMedian: { solved: number | null; unsolved: number | null };
  help: {
    assisted: number;
    solutionSeen: number;
    hintsRevealed: { hints: number; students: number }[];
  };
  prediction: SpreadJson & { correct: number };
  confidence: { again: number; practice: number; confident: number };
  tests: { testKey: string; verdicts: number; fail: number; missing: number }[];
}

export interface CurriculumJson {
  catalogs: {
    catalog: string;
    language: string;
    level: string | null;
    activeExercises: number;
    studentsStarted: number;
    studentsSolved: number;
    solvedMedian: number | null;
  }[];
  exercises: ExerciseJson[];
  worlds: {
    worldId: string;
    language: string;
    level: string | null;
    retired: boolean;
    exercises: number;
    solvedRows: number;
    studentsWithSeals: number;
    checkpoint: SpreadJson & { passed: number };
  }[];
  workshops: {
    workshopId: string;
    language: string;
    level: string | null;
    retired: boolean;
    studentsStarted: number;
    codeSealed: number;
    prediction: SpreadJson & { correct: number };
    stepsMarkedMedian: number | null;
    objectivesObservedMedian: number | null;
  }[];
  route: {
    marks: { kind: string; itemKey: string; students: number }[];
    quiz: (SpreadJson & { stepId: string })[];
  };
}

export interface QueueJson {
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

export interface RunJson {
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

export interface RunsJson {
  data: RunJson[];
  meta: { nextCursor: string | null; retentionDays: number };
}

export const STATS_MESSAGES = {
  stats_timeout: 'Las estadísticas tardaron demasiado. Probá de nuevo en un rato.',
  validation_failed: 'Hay datos que corregir.',
  too_long: 'El período puede tener hasta 366 días.',
} as const;

export const GENERATED_AT = '2026-10-07T15:00:00.000Z';
export const NEXT_RUNS = '019a0000-0000-7000-8000-000000000002';
const ZERO: OutcomeJson = { passed: 0, failed: 0, compileError: 0, runtimeError: 0, timeout: 0 };
const SIX_ACCOUNTS = [
  { role: 'admin', status: 'active', count: 1 },
  { role: 'admin', status: 'disabled', count: 0 },
  { role: 'admin', status: 'deleting', count: 0 },
  { role: 'student', status: 'active', count: 4 },
  { role: 'student', status: 'disabled', count: 1 },
  { role: 'student', status: 'deleting', count: 1 },
];

export function statsError(code: 'stats_timeout') {
  return { message: STATS_MESSAGES[code], code };
}

export function periodRejection(field: 'from' | 'to' | 'granularity', message: string) {
  return {
    message: STATS_MESSAGES.validation_failed,
    code: 'validation_failed',
    errors: { [field]: [message] },
  };
}

function interval(fields: Partial<IntervalJson> = {}): IntervalJson {
  return {
    attempts: ZERO,
    operations: { infraError: 0, canceled: 0 },
    importedAttempts: 0,
    firstSolves: { server: 0, imported: 0 },
    newStudents: 0,
    imports: 0,
    studentsWhoRan: 0,
    ...fields,
  };
}

function point(start: string, fields: Partial<IntervalJson> = {}): PointJson {
  return { start, ...interval(fields) };
}

function addDays(date: string, days: number): string {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

function period(from: string, to: string, granularity: PeriodJson['granularity']): PeriodJson {
  return { from, to, granularity, timezone: 'America/Argentina/Buenos_Aires' };
}

export const OCTOBER_WEEK = period('2026-10-01', '2026-10-07', 'day');

const DAY_DATA: OverviewJson = {
  accounts: SIX_ACCOUNTS,
  activeStudents: { lastDay: 1, lastWeek: 2, lastMonth: 3, never: 1 },
  invitations: { pending: 2, expired: 1, pendingAdmin: 1 },
  resetStudents: 1,
  totals: interval({
    attempts: { ...ZERO, passed: 4, failed: 1, compileError: 1 },
    operations: { infraError: 1, canceled: 1 },
    importedAttempts: 1,
    firstSolves: { server: 3, imported: 1 },
    newStudents: 2,
    imports: 1,
    studentsWhoRan: 4,
  }),
  series: [
    point('2026-10-01', {
      attempts: { ...ZERO, passed: 1, failed: 1 },
      firstSolves: { server: 1, imported: 0 },
      newStudents: 1,
      studentsWhoRan: 2,
    }),
    point('2026-10-02', {
      importedAttempts: 1,
      firstSolves: { server: 0, imported: 1 },
      imports: 1,
    }),
    point('2026-10-03', {
      attempts: { ...ZERO, passed: 2, compileError: 1 },
      operations: { infraError: 1, canceled: 0 },
      firstSolves: { server: 2, imported: 0 },
      studentsWhoRan: 2,
    }),
    point('2026-10-04', { newStudents: 1 }),
    point('2026-10-05', { attempts: { ...ZERO, passed: 1 }, studentsWhoRan: 1 }),
    point('2026-10-06', { operations: { infraError: 0, canceled: 1 } }),
    point('2026-10-07'),
  ],
};

export const OVERVIEW_DAY: StatsJson<OverviewJson> = {
  data: DAY_DATA,
  meta: { generatedAt: GENERATED_AT, period: OCTOBER_WEEK },
};

export const OVERVIEW_WEEK: StatsJson<OverviewJson> = {
  data: {
    ...DAY_DATA,
    totals: interval({
      attempts: { ...ZERO, passed: 8, failed: 2, timeout: 1 },
      studentsWhoRan: 4,
    }),
    series: [
      point('2026-10-01', { attempts: { ...ZERO, passed: 2 }, studentsWhoRan: 2 }),
      point('2026-10-05', { attempts: { ...ZERO, passed: 5, failed: 2 }, studentsWhoRan: 3 }),
      point('2026-10-12'),
      point('2026-10-19', { attempts: { ...ZERO, passed: 1, timeout: 1 }, studentsWhoRan: 1 }),
      point('2026-10-26'),
    ],
  },
  meta: { generatedAt: GENERATED_AT, period: period('2026-10-01', '2026-10-31', 'week') },
};

export const OVERVIEW_EMPTY: StatsJson<OverviewJson> = {
  data: {
    ...DAY_DATA,
    totals: interval(),
    series: DAY_DATA.series.map((entry) => point(entry.start)),
  },
  meta: { generatedAt: GENERATED_AT, period: OCTOBER_WEEK },
};

export function overviewOfDays(days: number): StatsJson<OverviewJson> {
  const from = '2025-10-07';
  const series = Array.from({ length: days }, (unused, index) =>
    point(addDays(from, index), {
      attempts: { ...ZERO, passed: index % 4 },
      studentsWhoRan: index % 4 === 0 ? 0 : 1,
    }),
  );
  return {
    data: { ...DAY_DATA, series },
    meta: { generatedAt: GENERATED_AT, period: period(from, addDays(from, days - 1), 'day') },
  };
}

function exercise(exerciseId: string, fields: Partial<ExerciseJson> = {}): ExerciseJson {
  return {
    exerciseId,
    catalog: 'lab',
    language: 'rust',
    level: null,
    retired: false,
    studentsStarted: 0,
    solved: { server: 0, imported: 0 },
    attempts: ZERO,
    operations: { infraError: 0, canceled: 0 },
    importedAttempts: 0,
    attemptsMedian: { solved: null, unsolved: null },
    help: { assisted: 0, solutionSeen: 0, hintsRevealed: [] },
    prediction: { answered: 0, correct: 0, options: [] },
    confidence: { again: 0, practice: 0, confident: 0 },
    tests: [],
    ...fields,
  };
}

const CURRICULUM_DATA: CurriculumJson = {
  catalogs: [
    {
      catalog: 'lab',
      language: 'rust',
      level: null,
      activeExercises: 100,
      studentsStarted: 6,
      studentsSolved: 4,
      solvedMedian: 1.5,
    },
    {
      catalog: 'quests',
      language: 'rust',
      level: null,
      activeExercises: 12,
      studentsStarted: 0,
      studentsSolved: 0,
      solvedMedian: null,
    },
    {
      catalog: 'essentials',
      language: 'rust',
      level: null,
      activeExercises: 5,
      studentsStarted: 0,
      studentsSolved: 0,
      solvedMedian: null,
    },
  ],
  exercises: [
    exercise('rust-01', {
      studentsStarted: 6,
      solved: { server: 2, imported: 1 },
      attempts: { ...ZERO, passed: 3, failed: 4, compileError: 1 },
      operations: { infraError: 1, canceled: 0 },
      importedAttempts: 1,
      attemptsMedian: { solved: 2, unsolved: 1.5 },
      help: {
        assisted: 2,
        solutionSeen: 1,
        hintsRevealed: [
          { hints: 0, students: 3 },
          { hints: 1, students: 2 },
          { hints: 2, students: 1 },
        ],
      },
      prediction: {
        answered: 6,
        correct: 4,
        options: [
          { option: 0, students: 4 },
          { option: 1, students: 1 },
          { option: 2, students: 1 },
        ],
      },
      confidence: { again: 1, practice: 2, confident: 3 },
      tests: [
        { testKey: 't1', verdicts: 8, fail: 4, missing: 1 },
        { testKey: 't2', verdicts: 8, fail: 1, missing: 0 },
        { testKey: 't3', verdicts: 7, fail: 0, missing: 2 },
      ],
    }),
    exercise('rust-02', {
      studentsStarted: 3,
      solved: { server: 1, imported: 0 },
      attempts: { ...ZERO, passed: 1, failed: 2 },
      prediction: {
        answered: 3,
        correct: 2,
        options: [
          { option: 1, students: 2 },
          { option: 0, students: 1 },
        ],
      },
    }),
    exercise('rust-999', {
      retired: true,
      studentsStarted: 4,
      solved: { server: 1, imported: 0 },
      attempts: { ...ZERO, failed: 1 },
    }),
    exercise('rust-03'),
  ],
  worlds: [
    {
      worldId: 'rust-world-1',
      language: 'rust',
      level: 'beginner',
      retired: false,
      exercises: 6,
      solvedRows: 9,
      studentsWithSeals: 2,
      checkpoint: {
        answered: 6,
        passed: 3,
        options: [
          { option: 0, students: 3 },
          { option: 1, students: 2 },
          { option: 2, students: 1 },
        ],
      },
    },
  ],
  workshops: [
    {
      workshopId: 'cache',
      language: 'rust',
      level: null,
      retired: false,
      studentsStarted: 2,
      codeSealed: 1,
      prediction: { answered: 1, correct: 1, options: [{ option: 1, students: 1 }] },
      stepsMarkedMedian: 0.5,
      objectivesObservedMedian: null,
    },
  ],
  route: {
    marks: [
      { kind: 'step', itemKey: 'rust-first-session', students: 3 },
      { kind: 'milestone', itemKey: 'rust-memory', students: 2 },
    ],
    quiz: [
      {
        stepId: 'rust-first-session',
        answered: 5,
        options: [
          { option: 1, students: 4 },
          { option: 0, students: 1 },
        ],
      },
    ],
  },
};

export const CURRICULUM: StatsJson<CurriculumJson> = {
  data: CURRICULUM_DATA,
  meta: { generatedAt: GENERATED_AT, period: OCTOBER_WEEK },
};

export function curriculumOfAll(): StatsJson<CurriculumJson> {
  const exercises = Object.entries(curriculumIds.exercises).map(([id, { language }], index) =>
    exercise(id, {
      language,
      studentsStarted: index % 7,
      solved: { server: index % 3, imported: 0 },
      attempts: { ...ZERO, passed: index % 5, failed: index % 4 },
    }),
  );
  return { ...CURRICULUM, data: { ...CURRICULUM_DATA, exercises } };
}

export const QUEUE: QueueJson = {
  data: {
    now: { queued: 2, running: 1, oldestQueuedSeconds: 120, maxWaiting: 32, slots: 4 },
    lastDay: {
      finished: 2,
      waitMs: { p50: 1500, p95: null },
      durationMs: { p50: 500, p95: 900 },
      infraErrors: [
        { reason: 'executor_busy', runs: 1 },
        { reason: 'gpu_on_fire', runs: 2 },
      ],
    },
  },
  meta: { generatedAt: GENERATED_AT },
};

export const QUEUE_LATER: QueueJson = {
  ...QUEUE,
  meta: { generatedAt: '2026-10-07T15:05:00.000Z' },
};

function run(id: string, fields: Partial<RunJson> = {}): RunJson {
  return {
    id,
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
    ...fields,
  };
}

export const RUNS_FIRST: RunsJson = {
  data: [
    run('019a0000-0000-7000-8000-000000000004', {
      status: 'infra_error',
      reason: 'executor_busy',
      executorPhase: null,
      exitCode: null,
      truncated: null,
      compileMs: null,
      runMs: null,
      startedAt: null,
    }),
    run('019a0000-0000-7000-8000-000000000003'),
  ],
  meta: { nextCursor: NEXT_RUNS, retentionDays: 14 },
};

export const RUNS_OLDER: RunsJson = {
  data: [run(NEXT_RUNS)],
  meta: { nextCursor: null, retentionDays: 14 },
};

export interface StudentJson {
  id: number;
  name: string;
  email: string;
  role: string;
  status: string;
  lastActivityAt: string | null;
  solved: { server: number; imported: number };
  attempts: { lastWeek: number; lastMonth: number };
  lastAttemptAt: string | null;
}

export const STUDENT_ANA: StudentJson = {
  id: ANA_ROW.id,
  name: ANA_ROW.name,
  email: ANA_ROW.email,
  role: 'student',
  status: 'active',
  lastActivityAt: '2026-10-06T13:00:00.000Z',
  solved: { server: 3, imported: 1 },
  attempts: { lastWeek: 2, lastMonth: 7 },
  lastAttemptAt: '2026-10-06T13:00:00.000Z',
};

export const STUDENT_NEVER: StudentJson = {
  id: 16,
  name: 'Dani Paz',
  email: 'dani@x.com',
  role: 'student',
  status: 'active',
  lastActivityAt: null,
  solved: { server: 0, imported: 0 },
  attempts: { lastWeek: 0, lastMonth: 0 },
  lastAttemptAt: null,
};

function exerciseRow(exerciseId: string, fields: Record<string, unknown> = {}) {
  return {
    exerciseId,
    state: 'started',
    solvedAt: null,
    serverSolvedAt: null,
    attemptCount: 0,
    lastAttemptAt: null,
    lastOutcome: null,
    assisted: false,
    solutionSeen: false,
    hintsRevealed: null,
    predictionAnswered: false,
    predictionCorrect: false,
    confidence: null,
    reviewDueAt: null,
    ...fields,
  };
}

const DETAIL_EXERCISES = [
  exerciseRow('rust-01', {
    state: 'solved',
    solvedAt: '2026-10-03T15:00:00.000Z',
    serverSolvedAt: '2026-10-03T15:00:00.000Z',
    attemptCount: 2,
    predictionAnswered: true,
    predictionCorrect: true,
  }),
  exerciseRow('rust-02', {
    state: 'attempted',
    attemptCount: 3,
    lastAttemptAt: '2026-10-06T13:00:00.000Z',
    lastOutcome: 'compile_error',
    predictionAnswered: true,
    predictionCorrect: false,
    hintsRevealed: 2,
  }),
  exerciseRow('rust-03'),
];

function detailData(exercises: unknown[]) {
  return {
    account: adminUser({ id: ANA_ROW.id, name: ANA_ROW.name, email: ANA_ROW.email }),
    progress: {
      epoch: 3,
      resetAt: '2026-10-03T15:00:00.000Z',
      lastActivityAt: '2026-10-06T13:00:00.000Z',
    },
    imports: [{ importedAt: '2026-10-02T12:00:00.000Z', source: 'storage', epoch: 1 }],
    solvedByCatalog: [{ catalog: 'lab', language: 'rust', server: 3, imported: 1 }],
    attempts: {
      inPeriod: {
        attempts: { ...ZERO, passed: 1, failed: 2, compileError: 1 },
        operations: { infraError: 0, canceled: 0 },
        importedAttempts: 0,
      },
      total: {
        attempts: { ...ZERO, passed: 4, failed: 3, compileError: 1 },
        operations: { infraError: 1, canceled: 0 },
        importedAttempts: 2,
      },
    },
    activity: DAY_DATA.series.map((entry, index) => ({
      start: entry.start,
      attempts: [0, 2, 0, 1, 0, 1, 0][index] ?? 0,
    })),
    quota: {
      active: 0,
      lastMinute: 1,
      lastDay: 4,
      sandboxMs: 90000,
      limits: { active: 1, perMinute: 10, perDay: 300, sandboxMinutes: 30 },
    },
    exercises,
    campaign: {
      checkpoints: [
        {
          worldId: 'rust-world-1',
          answered: true,
          passed: true,
          passedAt: '2026-10-04T12:00:00.000Z',
        },
      ],
      sealedExercises: 2,
    },
    workshops: [
      {
        workshopId: 'cache',
        language: 'rust',
        codeSealed: true,
        predictionAnswered: true,
        predictionCorrect: false,
        stepsMarked: 2,
        objectivesObserved: 1,
      },
    ],
    route: { steps: 3, milestones: 1, favorites: 2, quizAnswered: 4 },
  };
}

export const STUDENT_DETAIL = {
  data: detailData(DETAIL_EXERCISES),
  meta: { generatedAt: GENERATED_AT, period: OCTOBER_WEEK },
};

export function detailOfAll() {
  const exercises = Object.keys(curriculumIds.exercises).map((id, index) =>
    exerciseRow(id, { state: index % 3 === 0 ? 'solved' : 'attempted', attemptCount: index % 5 }),
  );
  return { data: detailData(exercises), meta: { generatedAt: GENERATED_AT, period: OCTOBER_WEEK } };
}

export const ACCOUNT_RUNS: RunsJson = {
  data: [
    run('019a0000-0000-7000-8000-000000000009', {
      account: { id: ANA_ROW.id, name: ANA_ROW.name },
    }),
  ],
  meta: { nextCursor: null, retentionDays: 14 },
};
