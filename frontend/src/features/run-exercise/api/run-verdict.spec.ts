import { describe, expect, it } from 'vitest';
import { hasPassingEvidence } from '../../../entities/exercise';
import { buildRunResult } from '../model/build-run-result';
import { verdictOfRun, withoutEvidence } from './run-verdict';
import { parseServerRun, type ServerRun } from './server-run';
import { RUN_NONCE, runBodyFactory, withData, type ServerRunBody } from './server-run.factory';

const EXERCISE = { tests: [{ id: 't1' }, { id: 't2' }, { id: 't3' }] };
const ALL_PASSED = new Map([
  ['t1', true],
  ['t2', true],
  ['t3', true],
]);
const NONE_PASSED = new Map([
  ['t1', false],
  ['t2', false],
  ['t3', false],
]);
const COMPILER = 'error[E0308]: mismatched types\n --> src/main.rs:4:5\n';

function runOf(overrides: Partial<ServerRunBody>): ServerRun {
  const run = parseServerRun(withData(runBodyFactory.build(overrides)));
  if (run === null) throw new Error('the factory built an unreadable run');
  return run;
}

describe('verdictOfRun (A4, «Del resultado del servidor a lo que ve el alumno»)', () => {
  it('passed: executed, every test, the output without evidence and the attempt', () => {
    expect(verdictOfRun(runOf({}), EXERCISE)).toEqual({
      kind: 'executed',
      success: true,
      stdout: '',
      stderr: '',
      tests: ALL_PASSED,
      customPassed: false,
      attemptId: 1873,
    });
  });

  it('failed without a reason: it ran, and the test that failed does not pass', () => {
    const verdict = verdictOfRun(
      runOf({
        status: 'failed',
        tests: [
          { key: 't1', outcome: 'pass' },
          { key: 't2', outcome: 'fail' },
          { key: 't3', outcome: 'pass' },
        ],
      }),
      EXERCISE,
    );

    expect(verdict).toMatchObject({
      kind: 'executed',
      success: true,
      tests: new Map([
        ['t1', true],
        ['t2', false],
        ['t3', true],
      ]),
    });
  });

  it.for([
    {
      case: 'failed for the cut output',
      status: 'failed',
      reason: 'output_limit',
      explanation:
        'El programa imprimió más de lo que el taller puede leer, y la salida se cortó antes de las pruebas.',
    },
    {
      case: 'failed for invalid evidence',
      status: 'failed',
      reason: 'evidence_invalid',
      explanation:
        'El programa terminó sin dejar correr todas las pruebas, o imprimió marcas que imitan las del taller.',
    },
    {
      case: 'compile_error for memory',
      status: 'compile_error',
      reason: 'oom',
      explanation: 'La compilación usó más memoria de la que el taller permite.',
    },
    {
      case: 'runtime_error for memory',
      status: 'runtime_error',
      reason: 'oom',
      explanation: 'El programa usó más memoria de la que el taller permite.',
    },
    {
      case: 'runtime_error for threads',
      status: 'runtime_error',
      reason: 'pids_limit',
      explanation: 'El programa lanzó más hilos de los que el taller permite.',
    },
    {
      case: 'timeout',
      status: 'timeout',
      reason: null,
      explanation: 'La ejecución superó el tiempo límite del taller y se cortó.',
    },
  ])(
    '$case: not a success, and the explanation goes first in the error output',
    ({ status, reason, explanation }) => {
      const verdict = verdictOfRun(
        runOf({ status, reason, stderr: 'thread main panicked' }),
        EXERCISE,
      );

      expect(verdict).toMatchObject({
        kind: 'executed',
        success: false,
        stderr: `${explanation}\n\nthread main panicked`,
      });
    },
  );

  describe('a program that is cut', () => {
    const marker = (key: string, outcome: string) =>
      `__TALLER_TEST__${RUN_NONCE}:${key}:${outcome}\n`;
    const stdout = `hola\n${marker('t1', 'PASS')}${marker('t2', 'FAIL')}`;

    it.each(['timeout', 'runtime_error'] as const)(
      '%s: keeps the tests that had passed, and is not a success',
      (status) => {
        const verdict = verdictOfRun(runOf({ status, stdout, tests: [] }), EXERCISE);

        expect(verdict).toMatchObject({
          success: false,
          stdout: 'hola\n',
          tests: new Map([
            ['t1', true],
            ['t2', false],
            ['t3', false],
          ]),
        });
      },
    );

    it('says nothing of the tests when part of the output is missing', () => {
      const run = runOf({ status: 'timeout', stdout, truncated: true, tests: [] });

      expect(verdictOfRun(run, EXERCISE)).toMatchObject({ tests: NONE_PASSED });
    });
  });

  it('a timeout without output keeps only the explanation', () => {
    const verdict = verdictOfRun(
      runOf({ status: 'timeout', stdout: '', stderr: null, tests: [] }),
      EXERCISE,
    );

    expect(verdict).toMatchObject({
      stderr: 'La ejecución superó el tiempo límite del taller y se cortó.',
      tests: NONE_PASSED,
    });
  });

  it('a compile_error without a reason keeps the diagnostics of the compiler as they are', () => {
    const verdict = verdictOfRun(
      runOf({
        status: 'compile_error',
        phase: 'compile',
        exitCode: 1,
        stdout: '',
        stderr: COMPILER,
        tests: [],
      }),
      EXERCISE,
    );

    expect(verdict).toEqual({
      kind: 'executed',
      success: false,
      stdout: '',
      stderr: COMPILER,
      tests: NONE_PASSED,
      customPassed: false,
      attemptId: 1873,
    });
  });

  it('a runtime_error with a signal keeps the panic for the diagnosis', () => {
    const panic = "thread 'main' panicked at src/main.rs:2:5:\nattempt to subtract with overflow\n";

    expect(
      verdictOfRun(
        runOf({ status: 'runtime_error', reason: 'signal', stderr: panic, tests: [] }),
        EXERCISE,
      ),
    ).toMatchObject({ success: false, stderr: panic });
  });

  it('infra_error is a failure of the workshop, with its attempt', () => {
    expect(
      verdictOfRun(runOf({ status: 'infra_error', reason: 'executor_busy' }), EXERCISE),
    ).toEqual({
      kind: 'transport-failure',
      message:
        'El taller no pudo ejecutar tu código por una falla propia, no de tu programa. Tu código sigue guardado; volvé a intentar en un momento.',
      attemptId: 1873,
    });
  });

  it('a run canceled for a disabled account shows the message of C3a, with its attempt', () => {
    expect(
      verdictOfRun(runOf({ status: 'canceled', reason: 'account_disabled' }), EXERCISE),
    ).toEqual({
      kind: 'transport-failure',
      message: 'Tu cuenta está deshabilitada. Consultá con quien administra el taller.',
      attemptId: 1873,
    });
  });

  it('a run canceled for another reason says it was canceled', () => {
    expect(verdictOfRun(runOf({ status: 'canceled', reason: null }), EXERCISE)).toMatchObject({
      kind: 'transport-failure',
      message: 'La ejecución se canceló antes de terminar. Tu código sigue guardado.',
    });
  });

  it('keeps what the student printed, whole, in the output', () => {
    const marker = `__TALLER_TEST__${RUN_NONCE}:t1:PASS\n`;

    expect(verdictOfRun(runOf({ stdout: `uno\n  dos\n${marker}tres` }), EXERCISE)).toMatchObject({
      stdout: 'uno\n  dos\ntres',
    });
  });

  it('a missing test does not count as passed and comes back as false', () => {
    const tests = [
      { key: 't1', outcome: 'pass' },
      { key: 't2', outcome: 'missing' },
      { key: 't3', outcome: 'pass' },
    ];

    expect(verdictOfRun(runOf({ status: 'failed', tests }), EXERCISE)).toMatchObject({
      success: true,
      tests: new Map([
        ['t1', true],
        ['t2', false],
        ['t3', true],
      ]),
    });
  });

  it('the custom test passes only with pass', () => {
    expect(verdictOfRun(runOf({ customTest: 'pass' }), EXERCISE)).toMatchObject({
      customPassed: true,
    });
    expect(verdictOfRun(runOf({ customTest: 'missing' }), EXERCISE)).toMatchObject({
      customPassed: false,
    });
  });

  it('a run without an attempt gives no attemptId', () => {
    expect(verdictOfRun(runOf({ status: 'failed', attemptId: null }), EXERCISE)).not.toHaveProperty(
      'attemptId',
    );
  });

  describe('the approval battery: only passed approves (FR-015, SC-002)', () => {
    const CONTEXT = { code: 'fn energia(c: i32) -> i32 { c * 7 }', customTest: '', now: 1 };
    const approves = (overrides: Partial<ServerRunBody>): boolean =>
      hasPassingEvidence(
        buildRunResult(EXERCISE, verdictOfRun(runOf(overrides), EXERCISE), CONTEXT),
        EXERCISE.tests,
      );

    it('passed with its three tests approves', () => {
      expect(approves({})).toBe(true);
    });

    it('passed with tests of other ids does not approve', () => {
      const tests = ['x1', 'x2', 'x3'].map((key) => ({ key, outcome: 'pass' }));

      expect(approves({ tests })).toBe(false);
    });

    it.for([
      ['failed', null],
      ['failed', 'output_limit'],
      ['failed', 'evidence_invalid'],
      ['compile_error', null],
      ['compile_error', 'oom'],
      ['runtime_error', null],
      ['runtime_error', 'signal'],
      ['runtime_error', 'oom'],
      ['runtime_error', 'pids_limit'],
      ['timeout', null],
      ['infra_error', 'executor_busy'],
      ['infra_error', 'executor_error'],
      ['infra_error', 'job_failed'],
      ['infra_error', 'expired'],
      ['canceled', null],
      ['canceled', 'account_disabled'],
      ['queued', null],
      ['running', null],
    ] as const)(
      '%s with reason %s never approves, even with the three tests in pass',
      ([status, reason]) => {
        expect(approves({ status, reason })).toBe(false);
      },
    );
  });
});

describe('withoutEvidence (FR-017)', () => {
  const TEST = `__TALLER_TEST__${RUN_NONCE}:t1:PASS`;
  const END = `__TALLER_END__${RUN_NONCE}:1`;

  it('drops the lines that only hold a marker or the sentinel', () => {
    expect(withoutEvidence(`hola\n${TEST}\n${END}\n`)).toBe('hola\n');
  });

  it('keeps the text the student printed on the same line as a marker', () => {
    expect(withoutEvidence(`sin salto${TEST}\n${END}\n`)).toBe('sin salto\n');
  });

  it('keeps the text the student printed after a marker on the same line', () => {
    expect(withoutEvidence(`${TEST}despues\n${END} y final\n`)).toBe('despues\n y final\n');
  });

  it('keeps a marker that imitates the workshop with another length', () => {
    expect(withoutEvidence('__TALLER_TEST__abc:t1:PASS\n')).toBe('__TALLER_TEST__abc:t1:PASS\n');
  });

  it('keeps the blank lines the program printed', () => {
    expect(withoutEvidence(`uno\n\ndos\n${TEST}\n`)).toBe('uno\n\ndos\n');
  });
});
