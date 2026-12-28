import type { AccountRole } from '../../../entities/session';
import {
  booleanAt,
  childAt,
  listAt,
  nullableBooleanAt,
  nullableNumberAt,
  nullableStringAt,
  numberAt,
  oneOfAt,
  readOrNull,
  recordAt,
  stringAt,
  UnexpectedShape,
  type JsonRecord,
} from './json-reader';
import { parseAdminUser } from './parse-admin';
import type { AccountStatus } from './types';
import type {
  AccountCount,
  ActivityPoint,
  AttemptBreakdown,
  CatalogStats,
  CheckpointProgress,
  Confidence,
  CurriculumStats,
  ExerciseProgressRow,
  ExerciseState,
  ExerciseStats,
  Granularity,
  HintCount,
  ImportRecord,
  InfraErrorCount,
  IntervalTotals,
  OperationCounts,
  OptionCount,
  OptionSpread,
  OutcomeCounts,
  Overview,
  Percentiles,
  PeriodMeta,
  PredictionStats,
  QueueStats,
  RouteMark,
  RouteMarkKind,
  RouteQuiz,
  RunRow,
  RunsPage,
  RunStatus,
  SeriesPoint,
  SolvedByCatalog,
  SolvedSplit,
  Stats,
  StudentDetail,
  StudentRow,
  TestStats,
  WorkshopProgress,
  WorkshopStats,
  WorldStats,
} from './usage-types';

const GRANULARITIES: readonly Granularity[] = ['day', 'week', 'month'];
const ROLES: readonly AccountRole[] = ['admin', 'student'];
const STATUSES: readonly AccountStatus[] = ['active', 'disabled', 'deleting'];
const MARK_KINDS: readonly RouteMarkKind[] = ['step', 'milestone', 'favorite'];

export const RUN_STATUSES: readonly RunStatus[] = [
  'queued',
  'running',
  'passed',
  'failed',
  'compile_error',
  'runtime_error',
  'timeout',
  'infra_error',
  'canceled',
];

function outcomesOf(record: JsonRecord): OutcomeCounts {
  return {
    passed: numberAt(record, 'passed'),
    failed: numberAt(record, 'failed'),
    compileError: numberAt(record, 'compileError'),
    runtimeError: numberAt(record, 'runtimeError'),
    timeout: numberAt(record, 'timeout'),
  };
}

function operationsOf(record: JsonRecord): OperationCounts {
  return { infraError: numberAt(record, 'infraError'), canceled: numberAt(record, 'canceled') };
}

function splitOf(record: JsonRecord): SolvedSplit {
  return { server: numberAt(record, 'server'), imported: numberAt(record, 'imported') };
}

function totalsOf(record: JsonRecord): IntervalTotals {
  return {
    attempts: outcomesOf(childAt(record, 'attempts')),
    operations: operationsOf(childAt(record, 'operations')),
    importedAttempts: numberAt(record, 'importedAttempts'),
    firstSolves: splitOf(childAt(record, 'firstSolves')),
    newStudents: numberAt(record, 'newStudents'),
    imports: numberAt(record, 'imports'),
    studentsWhoRan: numberAt(record, 'studentsWhoRan'),
  };
}

function pointOf(value: unknown): SeriesPoint {
  const record = recordAt(value, 'series');
  return { start: stringAt(record, 'start'), ...totalsOf(record) };
}

function accountCountOf(value: unknown): AccountCount {
  const record = recordAt(value, 'accounts');
  return {
    role: oneOfAt(record, 'role', ROLES),
    status: oneOfAt(record, 'status', STATUSES),
    count: numberAt(record, 'count'),
  };
}

function overviewOf(data: JsonRecord): Overview {
  const active = childAt(data, 'activeStudents');
  const invitations = childAt(data, 'invitations');
  return {
    accounts: listAt(data, 'accounts', accountCountOf),
    activeStudents: {
      lastDay: numberAt(active, 'lastDay'),
      lastWeek: numberAt(active, 'lastWeek'),
      lastMonth: numberAt(active, 'lastMonth'),
      never: numberAt(active, 'never'),
    },
    invitations: {
      pending: numberAt(invitations, 'pending'),
      expired: numberAt(invitations, 'expired'),
      pendingAdmin: numberAt(invitations, 'pendingAdmin'),
    },
    resetStudents: numberAt(data, 'resetStudents'),
    totals: totalsOf(childAt(data, 'totals')),
    series: listAt(data, 'series', pointOf),
  };
}

function periodOf(record: JsonRecord): PeriodMeta {
  return {
    from: stringAt(record, 'from'),
    to: stringAt(record, 'to'),
    granularity: oneOfAt(record, 'granularity', GRANULARITIES),
    timezone: stringAt(record, 'timezone'),
  };
}

function statsOf<T>(body: unknown, dataOf: (data: JsonRecord) => T): Stats<T> {
  const root = recordAt(body, 'body');
  const meta = childAt(root, 'meta');
  return {
    data: dataOf(childAt(root, 'data')),
    generatedAt: stringAt(meta, 'generatedAt'),
    period: periodOf(childAt(meta, 'period')),
  };
}

function optionOf(value: unknown): OptionCount {
  const record = recordAt(value, 'options');
  return { option: numberAt(record, 'option'), students: numberAt(record, 'students') };
}

function spreadOf(record: JsonRecord): OptionSpread {
  return { answered: numberAt(record, 'answered'), options: listAt(record, 'options', optionOf) };
}

function predictionOf(record: JsonRecord): PredictionStats {
  return { ...spreadOf(record), correct: numberAt(record, 'correct') };
}

function hintOf(value: unknown): HintCount {
  const record = recordAt(value, 'hintsRevealed');
  return { hints: numberAt(record, 'hints'), students: numberAt(record, 'students') };
}

function testOf(value: unknown): TestStats {
  const record = recordAt(value, 'tests');
  return {
    testKey: stringAt(record, 'testKey'),
    verdicts: numberAt(record, 'verdicts'),
    fail: numberAt(record, 'fail'),
    missing: numberAt(record, 'missing'),
  };
}

function catalogOf(value: unknown): CatalogStats {
  const record = recordAt(value, 'catalogs');
  return {
    catalog: stringAt(record, 'catalog'),
    language: stringAt(record, 'language'),
    level: nullableStringAt(record, 'level'),
    activeExercises: numberAt(record, 'activeExercises'),
    studentsStarted: numberAt(record, 'studentsStarted'),
    studentsSolved: numberAt(record, 'studentsSolved'),
    solvedMedian: nullableNumberAt(record, 'solvedMedian'),
  };
}

function exerciseOf(value: unknown): ExerciseStats {
  const record = recordAt(value, 'exercises');
  const median = childAt(record, 'attemptsMedian');
  const help = childAt(record, 'help');
  const confidence = childAt(record, 'confidence');
  return {
    exerciseId: stringAt(record, 'exerciseId'),
    catalog: stringAt(record, 'catalog'),
    language: stringAt(record, 'language'),
    level: nullableStringAt(record, 'level'),
    retired: booleanAt(record, 'retired'),
    studentsStarted: numberAt(record, 'studentsStarted'),
    solved: splitOf(childAt(record, 'solved')),
    attempts: outcomesOf(childAt(record, 'attempts')),
    operations: operationsOf(childAt(record, 'operations')),
    importedAttempts: numberAt(record, 'importedAttempts'),
    attemptsMedian: {
      solved: nullableNumberAt(median, 'solved'),
      unsolved: nullableNumberAt(median, 'unsolved'),
    },
    help: {
      assisted: numberAt(help, 'assisted'),
      solutionSeen: numberAt(help, 'solutionSeen'),
      hintsRevealed: listAt(help, 'hintsRevealed', hintOf),
    },
    prediction: predictionOf(childAt(record, 'prediction')),
    confidence: {
      again: numberAt(confidence, 'again'),
      practice: numberAt(confidence, 'practice'),
      confident: numberAt(confidence, 'confident'),
    },
    tests: listAt(record, 'tests', testOf),
  };
}

function worldOf(value: unknown): WorldStats {
  const record = recordAt(value, 'worlds');
  const checkpoint = childAt(record, 'checkpoint');
  return {
    worldId: stringAt(record, 'worldId'),
    language: stringAt(record, 'language'),
    level: nullableStringAt(record, 'level'),
    retired: booleanAt(record, 'retired'),
    exercises: numberAt(record, 'exercises'),
    solvedRows: numberAt(record, 'solvedRows'),
    studentsWithSeals: numberAt(record, 'studentsWithSeals'),
    checkpoint: { ...spreadOf(checkpoint), passed: numberAt(checkpoint, 'passed') },
  };
}

function workshopOf(value: unknown): WorkshopStats {
  const record = recordAt(value, 'workshops');
  return {
    workshopId: stringAt(record, 'workshopId'),
    language: stringAt(record, 'language'),
    level: nullableStringAt(record, 'level'),
    retired: booleanAt(record, 'retired'),
    studentsStarted: numberAt(record, 'studentsStarted'),
    codeSealed: numberAt(record, 'codeSealed'),
    prediction: predictionOf(childAt(record, 'prediction')),
    stepsMarkedMedian: nullableNumberAt(record, 'stepsMarkedMedian'),
    objectivesObservedMedian: nullableNumberAt(record, 'objectivesObservedMedian'),
  };
}

function markOf(value: unknown): RouteMark {
  const record = recordAt(value, 'marks');
  return {
    kind: oneOfAt(record, 'kind', MARK_KINDS),
    itemKey: stringAt(record, 'itemKey'),
    students: numberAt(record, 'students'),
  };
}

function quizOf(value: unknown): RouteQuiz {
  const record = recordAt(value, 'quiz');
  return { stepId: stringAt(record, 'stepId'), ...spreadOf(record) };
}

function curriculumOf(data: JsonRecord): CurriculumStats {
  const route = childAt(data, 'route');
  return {
    catalogs: listAt(data, 'catalogs', catalogOf),
    exercises: listAt(data, 'exercises', exerciseOf),
    worlds: listAt(data, 'worlds', worldOf),
    workshops: listAt(data, 'workshops', workshopOf),
    route: { marks: listAt(route, 'marks', markOf), quiz: listAt(route, 'quiz', quizOf) },
  };
}

function percentilesOf(record: JsonRecord): Percentiles {
  return { p50: nullableNumberAt(record, 'p50'), p95: nullableNumberAt(record, 'p95') };
}

function infraErrorOf(value: unknown): InfraErrorCount {
  const record = recordAt(value, 'infraErrors');
  return { reason: nullableStringAt(record, 'reason'), runs: numberAt(record, 'runs') };
}

function queueOf(body: unknown): QueueStats {
  const root = recordAt(body, 'body');
  const data = childAt(root, 'data');
  const now = childAt(data, 'now');
  const lastDay = childAt(data, 'lastDay');
  return {
    now: {
      queued: numberAt(now, 'queued'),
      running: numberAt(now, 'running'),
      oldestQueuedSeconds: nullableNumberAt(now, 'oldestQueuedSeconds'),
      maxWaiting: numberAt(now, 'maxWaiting'),
      slots: numberAt(now, 'slots'),
    },
    lastDay: {
      finished: numberAt(lastDay, 'finished'),
      waitMs: percentilesOf(childAt(lastDay, 'waitMs')),
      durationMs: percentilesOf(childAt(lastDay, 'durationMs')),
      infraErrors: listAt(lastDay, 'infraErrors', infraErrorOf),
    },
    generatedAt: stringAt(childAt(root, 'meta'), 'generatedAt'),
  };
}

function runOf(value: unknown): RunRow {
  const record = recordAt(value, 'data');
  const account = childAt(record, 'account');
  return {
    id: stringAt(record, 'id'),
    account: { id: numberAt(account, 'id'), name: stringAt(account, 'name') },
    exerciseId: stringAt(record, 'exerciseId'),
    language: stringAt(record, 'language'),
    status: oneOfAt(record, 'status', RUN_STATUSES),
    reason: nullableStringAt(record, 'reason'),
    executorPhase: nullableStringAt(record, 'executorPhase'),
    exitCode: nullableNumberAt(record, 'exitCode'),
    truncated: nullableBooleanAt(record, 'truncated'),
    compileMs: nullableNumberAt(record, 'compileMs'),
    runMs: nullableNumberAt(record, 'runMs'),
    createdAt: stringAt(record, 'createdAt'),
    startedAt: nullableStringAt(record, 'startedAt'),
    finishedAt: nullableStringAt(record, 'finishedAt'),
    cancelRequested: booleanAt(record, 'cancelRequested'),
  };
}

function runsPageOf(body: unknown): RunsPage {
  const root = recordAt(body, 'body');
  const meta = childAt(root, 'meta');
  return {
    runs: listAt(root, 'data', runOf),
    nextCursor: nullableStringAt(meta, 'nextCursor'),
    retentionDays: numberAt(meta, 'retentionDays'),
  };
}

export function parseOverview(body: unknown): Stats<Overview> | null {
  return readOrNull(() => statsOf(body, overviewOf));
}

export function parseCurriculumStats(body: unknown): Stats<CurriculumStats> | null {
  return readOrNull(() => statsOf(body, curriculumOf));
}

export function parseQueue(body: unknown): QueueStats | null {
  return readOrNull(() => queueOf(body));
}

export function parseRunsPage(body: unknown): RunsPage | null {
  return readOrNull(() => runsPageOf(body));
}

const STATES: readonly ExerciseState[] = ['solved', 'attempted', 'started'];
const CONFIDENCES: readonly Confidence[] = ['again', 'practice', 'confident'];

function studentRowOf(value: unknown): StudentRow {
  const record = recordAt(value, 'data');
  const attempts = childAt(record, 'attempts');
  return {
    id: numberAt(record, 'id'),
    name: stringAt(record, 'name'),
    email: stringAt(record, 'email'),
    role: oneOfAt(record, 'role', ROLES),
    status: oneOfAt(record, 'status', STATUSES),
    lastActivityAt: nullableStringAt(record, 'lastActivityAt'),
    solved: splitOf(childAt(record, 'solved')),
    attempts: {
      lastWeek: numberAt(attempts, 'lastWeek'),
      lastMonth: numberAt(attempts, 'lastMonth'),
    },
    lastAttemptAt: nullableStringAt(record, 'lastAttemptAt'),
  };
}

function breakdownOf(record: JsonRecord): AttemptBreakdown {
  return {
    attempts: outcomesOf(childAt(record, 'attempts')),
    operations: operationsOf(childAt(record, 'operations')),
    importedAttempts: numberAt(record, 'importedAttempts'),
  };
}

function importOf(value: unknown): ImportRecord {
  const record = recordAt(value, 'imports');
  return {
    importedAt: stringAt(record, 'importedAt'),
    source: stringAt(record, 'source'),
    epoch: numberAt(record, 'epoch'),
  };
}

function solvedByCatalogOf(value: unknown): SolvedByCatalog {
  const record = recordAt(value, 'solvedByCatalog');
  return {
    catalog: stringAt(record, 'catalog'),
    language: stringAt(record, 'language'),
    server: numberAt(record, 'server'),
    imported: numberAt(record, 'imported'),
  };
}

function activityOf(value: unknown): ActivityPoint {
  const record = recordAt(value, 'activity');
  return { start: stringAt(record, 'start'), attempts: numberAt(record, 'attempts') };
}

function confidenceOf(record: JsonRecord): Confidence | null {
  return record.confidence === null ? null : oneOfAt(record, 'confidence', CONFIDENCES);
}

function exerciseRowOf(value: unknown): ExerciseProgressRow {
  const record = recordAt(value, 'exercises');
  return {
    exerciseId: stringAt(record, 'exerciseId'),
    state: oneOfAt(record, 'state', STATES),
    solvedAt: nullableStringAt(record, 'solvedAt'),
    serverSolvedAt: nullableStringAt(record, 'serverSolvedAt'),
    attemptCount: numberAt(record, 'attemptCount'),
    lastAttemptAt: nullableStringAt(record, 'lastAttemptAt'),
    lastOutcome: nullableStringAt(record, 'lastOutcome'),
    assisted: booleanAt(record, 'assisted'),
    solutionSeen: booleanAt(record, 'solutionSeen'),
    hintsRevealed: nullableNumberAt(record, 'hintsRevealed'),
    predictionAnswered: booleanAt(record, 'predictionAnswered'),
    predictionCorrect: booleanAt(record, 'predictionCorrect'),
    confidence: confidenceOf(record),
    reviewDueAt: nullableStringAt(record, 'reviewDueAt'),
  };
}

function checkpointOf(value: unknown): CheckpointProgress {
  const record = recordAt(value, 'checkpoints');
  return {
    worldId: stringAt(record, 'worldId'),
    answered: booleanAt(record, 'answered'),
    passed: booleanAt(record, 'passed'),
    passedAt: nullableStringAt(record, 'passedAt'),
  };
}

function workshopProgressOf(value: unknown): WorkshopProgress {
  const record = recordAt(value, 'workshops');
  return {
    workshopId: stringAt(record, 'workshopId'),
    language: stringAt(record, 'language'),
    codeSealed: booleanAt(record, 'codeSealed'),
    predictionAnswered: booleanAt(record, 'predictionAnswered'),
    predictionCorrect: booleanAt(record, 'predictionCorrect'),
    stepsMarked: numberAt(record, 'stepsMarked'),
    objectivesObserved: numberAt(record, 'objectivesObserved'),
  };
}

function studentDetailOf(data: JsonRecord): StudentDetail {
  const account = parseAdminUser(data.account);
  if (account === null) throw new UnexpectedShape('account');
  const progress = childAt(data, 'progress');
  const attempts = childAt(data, 'attempts');
  const quota = childAt(data, 'quota');
  const limits = childAt(quota, 'limits');
  const campaign = childAt(data, 'campaign');
  const route = childAt(data, 'route');
  return {
    account,
    progress: {
      epoch: numberAt(progress, 'epoch'),
      resetAt: nullableStringAt(progress, 'resetAt'),
      lastActivityAt: nullableStringAt(progress, 'lastActivityAt'),
    },
    imports: listAt(data, 'imports', importOf),
    solvedByCatalog: listAt(data, 'solvedByCatalog', solvedByCatalogOf),
    attempts: {
      inPeriod: breakdownOf(childAt(attempts, 'inPeriod')),
      total: breakdownOf(childAt(attempts, 'total')),
    },
    activity: listAt(data, 'activity', activityOf),
    quota: {
      active: numberAt(quota, 'active'),
      lastMinute: numberAt(quota, 'lastMinute'),
      lastDay: numberAt(quota, 'lastDay'),
      sandboxMs: numberAt(quota, 'sandboxMs'),
      limits: {
        active: numberAt(limits, 'active'),
        perMinute: numberAt(limits, 'perMinute'),
        perDay: numberAt(limits, 'perDay'),
        sandboxMinutes: numberAt(limits, 'sandboxMinutes'),
      },
    },
    exercises: listAt(data, 'exercises', exerciseRowOf),
    campaign: {
      checkpoints: listAt(campaign, 'checkpoints', checkpointOf),
      sealedExercises: numberAt(campaign, 'sealedExercises'),
    },
    workshops: listAt(data, 'workshops', workshopProgressOf),
    route: {
      steps: numberAt(route, 'steps'),
      milestones: numberAt(route, 'milestones'),
      favorites: numberAt(route, 'favorites'),
      quizAnswered: numberAt(route, 'quizAnswered'),
    },
  };
}

export function parseStudentRow(value: unknown): StudentRow | null {
  return readOrNull(() => studentRowOf(value));
}

export function parseStudentDetail(body: unknown): Stats<StudentDetail> | null {
  return readOrNull(() => statsOf(body, studentDetailOf));
}
