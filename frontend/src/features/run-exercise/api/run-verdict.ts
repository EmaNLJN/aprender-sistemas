import {
  SERVER_EXPLANATIONS,
  WORKSHOP_FAILURE,
  type ServerExplanation,
} from '../../../entities/exercise';
import type { RunVerdict } from '../model/transport';
import type { ServerRun } from './server-run';

export const ACCOUNT_DISABLED =
  'Tu cuenta está deshabilitada. Consultá con quien administra el taller.';
export const RUN_CANCELED = 'La ejecución se canceló antes de terminar. Tu código sigue guardado.';

interface ExpectedTests {
  readonly tests: readonly { readonly id: string }[];
}

// The markers of specs/005-b2-api-ejecuciones/contracts/harness-template.md, with any 32-hex nonce.
const EVIDENCE =
  /__TALLER_(?:TEST__[0-9a-f]{32}:[A-Za-z0-9_]{1,64}:(?:PASS|FAIL)|END__[0-9a-f]{32}:[0-9]+)/g;

const EXPLANATIONS: Readonly<Record<string, ServerExplanation>> = {
  'failed:output_limit': SERVER_EXPLANATIONS.outputLimit,
  'failed:evidence_invalid': SERVER_EXPLANATIONS.evidenceInvalid,
  'compile_error:oom': SERVER_EXPLANATIONS.compileMemory,
  'runtime_error:oom': SERVER_EXPLANATIONS.runMemory,
  'runtime_error:pids_limit': SERVER_EXPLANATIONS.threads,
};

export function withoutEvidence(output: string): string {
  return output
    .split('\n')
    .flatMap((line) => {
      const rest = line.replace(EVIDENCE, '');
      return rest === line || rest.trim() !== '' ? [rest] : [];
    })
    .join('\n');
}

function explanationOf(run: ServerRun): ServerExplanation | undefined {
  if (run.status === 'timeout') return SERVER_EXPLANATIONS.timeout;
  return EXPLANATIONS[`${run.status}:${run.reason ?? ''}`];
}

function withExplanation(explanation: ServerExplanation | undefined, stderr: string): string {
  if (explanation === undefined) return stderr;
  return stderr === '' ? explanation.explanation : `${explanation.explanation}\n\n${stderr}`;
}

function succeeded(run: ServerRun, tests: ReadonlyMap<string, boolean>): boolean {
  if (run.status === 'passed') return true;
  if (run.status !== 'failed' || run.reason !== null) return false;
  return [...tests.values()].includes(false);
}

function failureMessage(run: ServerRun): string {
  if (run.status === 'infra_error') return WORKSHOP_FAILURE;
  return run.reason === 'account_disabled' ? ACCOUNT_DISABLED : RUN_CANCELED;
}

export function verdictOfRun(run: ServerRun, exercise: ExpectedTests): RunVerdict {
  const attempt = run.attemptId === null ? {} : { attemptId: run.attemptId };
  if (run.status === 'infra_error' || run.status === 'canceled')
    return { kind: 'transport-failure', message: failureMessage(run), ...attempt };
  const outcomes = new Map(run.tests.map((test) => [test.key, test.outcome === 'pass']));
  const tests = new Map(exercise.tests.map((test) => [test.id, outcomes.get(test.id) === true]));
  return {
    kind: 'executed',
    success: succeeded(run, tests),
    stdout: withoutEvidence(run.stdout ?? ''),
    stderr: withExplanation(explanationOf(run), withoutEvidence(run.stderr ?? '')),
    tests,
    customPassed: run.customTest === 'pass',
    ...attempt,
  };
}
