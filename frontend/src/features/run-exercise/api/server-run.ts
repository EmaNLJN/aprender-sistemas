import { isPlainObject } from '../../../shared/lib/is-plain-object';

export const RUN_STATUSES = [
  'queued',
  'running',
  'passed',
  'failed',
  'compile_error',
  'runtime_error',
  'timeout',
  'infra_error',
  'canceled',
] as const;
export type RunStatus = (typeof RUN_STATUSES)[number];

export const TEST_OUTCOMES = ['pass', 'fail', 'missing'] as const;
export type TestOutcome = (typeof TEST_OUTCOMES)[number];

export interface ServerTest {
  readonly key: string;
  readonly outcome: TestOutcome;
}

export interface ServerRun {
  readonly id: string;
  readonly status: RunStatus;
  readonly reason: string | null;
  readonly queuePosition: number | null;
  readonly stdout: string | null;
  readonly stderr: string | null;
  readonly truncated: boolean;
  readonly tests: readonly ServerTest[];
  readonly customTest: TestOutcome | null;
  readonly attemptId: number | null;
}

export const FINAL_STATUSES: ReadonlySet<RunStatus> = new Set<RunStatus>([
  'passed',
  'failed',
  'compile_error',
  'runtime_error',
  'timeout',
  'infra_error',
  'canceled',
]);

function isOneOf<T extends string>(values: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && (values as readonly string[]).includes(value);
}

function isTextOrNull(value: unknown): boolean {
  return value === null || typeof value === 'string';
}

function isCountOrNull(value: unknown): boolean {
  return value === null || (Number.isSafeInteger(value) && (value as number) > 0);
}

const FIELD_CHECKS: readonly (readonly [string, (value: unknown) => boolean])[] = [
  ['id', (value) => typeof value === 'string'],
  ['status', (value) => isOneOf(RUN_STATUSES, value)],
  ['reason', isTextOrNull],
  ['queuePosition', isCountOrNull],
  ['stdout', isTextOrNull],
  ['stderr', isTextOrNull],
  ['customTest', (value) => value === null || isOneOf(TEST_OUTCOMES, value)],
  ['attemptId', isCountOrNull],
];

function testsOf(value: unknown): ServerTest[] | null {
  if (!Array.isArray(value)) return null;
  const tests: ServerTest[] = [];
  for (const entry of value) {
    if (!isPlainObject(entry) || typeof entry.key !== 'string') return null;
    if (!isOneOf(TEST_OUTCOMES, entry.outcome)) return null;
    tests.push({ key: entry.key, outcome: entry.outcome });
  }
  return tests;
}

export function parseServerRun(body: unknown): ServerRun | null {
  if (!isPlainObject(body) || !isPlainObject(body.data)) return null;
  const data = body.data;
  const tests = testsOf(data.tests);
  if (tests === null || !FIELD_CHECKS.every(([field, check]) => check(data[field]))) return null;
  return {
    id: data.id as string,
    status: data.status as RunStatus,
    reason: data.reason as string | null,
    queuePosition: data.queuePosition as number | null,
    stdout: data.stdout as string | null,
    stderr: data.stderr as string | null,
    truncated: data.truncated === true,
    tests,
    customTest: data.customTest as TestOutcome | null,
    attemptId: data.attemptId as number | null,
  };
}
