import type { AccountRole } from '../../../entities/session';
import type { ExerciseLevelId } from '../../../shared/config/levels';
import type { AccountStatus, AdminUser } from './types';

export type Granularity = 'day' | 'week' | 'month';
export type UsageView = 'overview' | 'exercises' | 'students' | 'runs';
export type ExerciseLanguage = 'rust' | 'go';
export type RunStatus =
  | 'queued'
  | 'running'
  | 'passed'
  | 'failed'
  | 'compile_error'
  | 'runtime_error'
  | 'timeout'
  | 'infra_error'
  | 'canceled';
export type RouteMarkKind = 'step' | 'milestone' | 'favorite';

export interface PeriodRequest {
  readonly from: string;
  readonly to: string;
  readonly granularity: Granularity;
}
export interface PeriodMeta extends PeriodRequest {
  readonly timezone: string;
}
export interface Stats<T> {
  readonly data: T;
  readonly generatedAt: string;
  readonly period: PeriodMeta;
}

export interface OutcomeCounts {
  readonly passed: number;
  readonly failed: number;
  readonly compileError: number;
  readonly runtimeError: number;
  readonly timeout: number;
}
export interface OperationCounts {
  readonly infraError: number;
  readonly canceled: number;
}
export interface SolvedSplit {
  readonly server: number;
  readonly imported: number;
}
export interface IntervalTotals {
  readonly attempts: OutcomeCounts;
  readonly operations: OperationCounts;
  readonly importedAttempts: number;
  readonly firstSolves: SolvedSplit;
  readonly newStudents: number;
  readonly imports: number;
  readonly studentsWhoRan: number;
}
export interface SeriesPoint extends IntervalTotals {
  readonly start: string;
}
export interface AccountCount {
  readonly role: AccountRole;
  readonly status: AccountStatus;
  readonly count: number;
}
export interface ActiveStudents {
  readonly lastDay: number;
  readonly lastWeek: number;
  readonly lastMonth: number;
  readonly never: number;
}
export interface InvitationCounts {
  readonly pending: number;
  readonly expired: number;
  readonly pendingAdmin: number;
}
export interface Overview {
  readonly accounts: readonly AccountCount[];
  readonly activeStudents: ActiveStudents;
  readonly invitations: InvitationCounts;
  readonly resetStudents: number;
  readonly totals: IntervalTotals;
  readonly series: readonly SeriesPoint[];
}

export interface OptionCount {
  readonly option: number;
  readonly students: number;
}
export interface OptionSpread {
  readonly answered: number;
  readonly options: readonly OptionCount[];
}
export interface PredictionStats extends OptionSpread {
  readonly correct: number;
}
export interface CheckpointStats extends OptionSpread {
  readonly passed: number;
}
export interface HintCount {
  readonly hints: number;
  readonly students: number;
}
export interface HelpStats {
  readonly assisted: number;
  readonly solutionSeen: number;
  readonly hintsRevealed: readonly HintCount[];
}
export interface ConfidenceCounts {
  readonly again: number;
  readonly practice: number;
  readonly confident: number;
}
export interface TestStats {
  readonly testKey: string;
  readonly verdicts: number;
  readonly fail: number;
  readonly missing: number;
}
export interface AttemptsMedian {
  readonly solved: number | null;
  readonly unsolved: number | null;
}
export interface CatalogStats {
  readonly catalog: string;
  readonly language: string;
  readonly level: string | null;
  readonly activeExercises: number;
  readonly studentsStarted: number;
  readonly studentsSolved: number;
  readonly solvedMedian: number | null;
}
export interface ExerciseStats {
  readonly exerciseId: string;
  readonly catalog: string;
  readonly language: string;
  readonly level: string | null;
  readonly retired: boolean;
  readonly studentsStarted: number;
  readonly solved: SolvedSplit;
  readonly attempts: OutcomeCounts;
  readonly operations: OperationCounts;
  readonly importedAttempts: number;
  readonly attemptsMedian: AttemptsMedian;
  readonly help: HelpStats;
  readonly prediction: PredictionStats;
  readonly confidence: ConfidenceCounts;
  readonly tests: readonly TestStats[];
}
export interface WorldStats {
  readonly worldId: string;
  readonly language: string;
  readonly level: string | null;
  readonly retired: boolean;
  readonly exercises: number;
  readonly solvedRows: number;
  readonly studentsWithSeals: number;
  readonly checkpoint: CheckpointStats;
}
export interface WorkshopStats {
  readonly workshopId: string;
  readonly language: string;
  readonly level: string | null;
  readonly retired: boolean;
  readonly studentsStarted: number;
  readonly codeSealed: number;
  readonly prediction: PredictionStats;
  readonly stepsMarkedMedian: number | null;
  readonly objectivesObservedMedian: number | null;
}
export interface RouteMark {
  readonly kind: RouteMarkKind;
  readonly itemKey: string;
  readonly students: number;
}
export interface RouteQuiz extends OptionSpread {
  readonly stepId: string;
}
export interface RouteStats {
  readonly marks: readonly RouteMark[];
  readonly quiz: readonly RouteQuiz[];
}
export interface CurriculumStats {
  readonly catalogs: readonly CatalogStats[];
  readonly exercises: readonly ExerciseStats[];
  readonly worlds: readonly WorldStats[];
  readonly workshops: readonly WorkshopStats[];
  readonly route: RouteStats;
}
export interface CurriculumFilters {
  readonly catalog: string;
  readonly language: '' | ExerciseLanguage;
  readonly level: '' | ExerciseLevelId;
}

export interface Percentiles {
  readonly p50: number | null;
  readonly p95: number | null;
}
export interface InfraErrorCount {
  readonly reason: string | null;
  readonly runs: number;
}
export interface QueueNow {
  readonly queued: number;
  readonly running: number;
  readonly oldestQueuedSeconds: number | null;
  readonly maxWaiting: number;
  readonly slots: number;
}
export interface QueueLastDay {
  readonly finished: number;
  readonly waitMs: Percentiles;
  readonly durationMs: Percentiles;
  readonly infraErrors: readonly InfraErrorCount[];
}
export interface QueueStats {
  readonly now: QueueNow;
  readonly lastDay: QueueLastDay;
  readonly generatedAt: string;
}

export interface RunAccount {
  readonly id: number;
  readonly name: string;
}
export interface RunRow {
  readonly id: string;
  readonly account: RunAccount;
  readonly exerciseId: string;
  readonly language: string;
  readonly status: RunStatus;
  readonly reason: string | null;
  readonly executorPhase: string | null;
  readonly exitCode: number | null;
  readonly truncated: boolean | null;
  readonly compileMs: number | null;
  readonly runMs: number | null;
  readonly createdAt: string;
  readonly startedAt: string | null;
  readonly finishedAt: string | null;
  readonly cancelRequested: boolean;
}
export interface RunsPage {
  readonly runs: readonly RunRow[];
  readonly nextCursor: string | null;
  readonly retentionDays: number;
}
export interface RunFilters {
  readonly status: '' | RunStatus;
  readonly exercise: string;
  readonly since: string;
}

export type StudentSort = 'name' | 'lastActivity' | '-lastActivity' | '-createdAt';
export type ExerciseState = 'solved' | 'attempted' | 'started';
export type Confidence = keyof ConfidenceCounts;

export interface StudentQuery {
  readonly page: number;
  readonly q: string;
  readonly inactiveSince: string;
  readonly sort: StudentSort;
}

export interface StudentAttempts {
  readonly lastWeek: number;
  readonly lastMonth: number;
}

export interface StudentRow {
  readonly id: number;
  readonly name: string;
  readonly email: string;
  readonly role: AccountRole;
  readonly status: AccountStatus;
  readonly lastActivityAt: string | null;
  readonly solved: SolvedSplit;
  readonly attempts: StudentAttempts;
  readonly lastAttemptAt: string | null;
}

export interface StudentProgress {
  readonly epoch: number;
  readonly resetAt: string | null;
  readonly lastActivityAt: string | null;
}

export interface ImportRecord {
  readonly importedAt: string;
  readonly source: string;
  readonly epoch: number;
}

export interface SolvedByCatalog {
  readonly catalog: string;
  readonly language: string;
  readonly server: number;
  readonly imported: number;
}

export interface AttemptBreakdown {
  readonly attempts: OutcomeCounts;
  readonly operations: OperationCounts;
  readonly importedAttempts: number;
}

export interface ActivityPoint {
  readonly start: string;
  readonly attempts: number;
}

export interface QuotaLimits {
  readonly active: number;
  readonly perMinute: number;
  readonly perDay: number;
  readonly sandboxMinutes: number;
}

export interface QuotaUse {
  readonly active: number;
  readonly lastMinute: number;
  readonly lastDay: number;
  readonly sandboxMs: number;
  readonly limits: QuotaLimits;
}

export interface ExerciseProgressRow {
  readonly exerciseId: string;
  readonly state: ExerciseState;
  readonly solvedAt: string | null;
  readonly serverSolvedAt: string | null;
  readonly attemptCount: number;
  readonly lastAttemptAt: string | null;
  readonly lastOutcome: string | null;
  readonly assisted: boolean;
  readonly solutionSeen: boolean;
  readonly hintsRevealed: number | null;
  readonly predictionAnswered: boolean;
  readonly predictionCorrect: boolean;
  readonly confidence: Confidence | null;
  readonly reviewDueAt: string | null;
}

export interface CheckpointProgress {
  readonly worldId: string;
  readonly answered: boolean;
  readonly passed: boolean;
  readonly passedAt: string | null;
}

export interface WorkshopProgress {
  readonly workshopId: string;
  readonly language: string;
  readonly codeSealed: boolean;
  readonly predictionAnswered: boolean;
  readonly predictionCorrect: boolean;
  readonly stepsMarked: number;
  readonly objectivesObserved: number;
}

export interface RouteProgress {
  readonly steps: number;
  readonly milestones: number;
  readonly favorites: number;
  readonly quizAnswered: number;
}

export interface CampaignProgress {
  readonly checkpoints: readonly CheckpointProgress[];
  readonly sealedExercises: number;
}

export interface StudentAttemptTotals {
  readonly inPeriod: AttemptBreakdown;
  readonly total: AttemptBreakdown;
}

export interface StudentDetail {
  readonly account: AdminUser;
  readonly progress: StudentProgress;
  readonly imports: readonly ImportRecord[];
  readonly solvedByCatalog: readonly SolvedByCatalog[];
  readonly attempts: StudentAttemptTotals;
  readonly activity: readonly ActivityPoint[];
  readonly quota: QuotaUse;
  readonly exercises: readonly ExerciseProgressRow[];
  readonly campaign: CampaignProgress;
  readonly workshops: readonly WorkshopProgress[];
  readonly route: RouteProgress;
}
