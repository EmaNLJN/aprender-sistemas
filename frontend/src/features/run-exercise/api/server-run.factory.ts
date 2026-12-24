import { Factory } from 'fishery';

export const RUN_ID = '0199f4a2-8e03-7c5a-b3d1-9a77c0de4f21';
export const RUN_NONCE = '2f0c4d1e9a8b7c6d5e4f3a2b1c0d9e8f';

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

function marker(key: string, outcome: 'PASS' | 'FAIL'): string {
  return `__TALLER_TEST__${RUN_NONCE}:${key}:${outcome}\n`;
}

export const runBodyFactory = Factory.define<ServerRunBody>(() => ({
  id: RUN_ID,
  status: 'passed',
  reason: null,
  queuePosition: null,
  exerciseId: 'rust-01',
  language: 'rust',
  createdAt: '2026-10-05T16:21:07.412Z',
  startedAt: '2026-10-05T16:21:07.903Z',
  finishedAt: '2026-10-05T16:21:08.511Z',
  phase: 'run',
  exitCode: 0,
  compileMs: 412,
  runMs: 31,
  truncated: false,
  stdout: `${marker('t1', 'PASS')}${marker('t2', 'PASS')}${marker('t3', 'PASS')}__TALLER_END__${RUN_NONCE}:3\n`,
  stderr: '',
  tests: [
    { key: 't1', outcome: 'pass' },
    { key: 't2', outcome: 'pass' },
    { key: 't3', outcome: 'pass' },
  ],
  customTest: null,
  attemptId: 1873,
}));

export function waitingRunBody(
  status: 'queued' | 'running',
  queuePosition: number | null = null,
): ServerRunBody {
  return runBodyFactory.build({
    status,
    queuePosition,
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
    attemptId: null,
  });
}

export function withData(run: ServerRunBody): { data: ServerRunBody } {
  return { data: run };
}
