import { isChallenge } from './challenge';
import { diagnose, type Diagnosis } from './diagnose';
import type { LabResultV1 } from './lab-result';
import type { LabRecord } from './merge-record';
import { isResultCurrent, isReviewComplete } from './selectors';
import { SERVER_EXPLANATIONS } from './server-explanations';
import type { Exercise } from './types';

export type ReviewState =
  | { kind: 'running' }
  | { kind: 'unrun' }
  | { kind: 'stale' }
  | { kind: 'transport-failure'; message: string }
  | { kind: 'passed'; passedCount: number }
  | { kind: 'partial'; passedCount: number; failure: string }
  | { kind: 'error'; diagnosis: Diagnosis };

type ReviewedExercise = Pick<Exercise, 'topicId' | 'language' | 'starter' | 'tests' | 'review'>;

function firstFailure(exercise: ReviewedExercise, result: LabResultV1): string {
  const failing = exercise.tests.find(
    (test) => !result.tests.find((outcome) => outcome.id === test.id)?.passed,
  );
  return failing?.failure || exercise.review.pitfall;
}

const TOO_MANY_STEPS =
  'Si con entradas chicas termina, no es un bucle sin fin: da demasiados pasos con las grandes. Mirá las restricciones y contá cuántos pasos da con la entrada más larga.';

function diagnosisOf(exercise: ReviewedExercise, result: LabResultV1): Diagnosis {
  const diagnosis = diagnose(result.stderr, exercise.language);
  const outOfTime = diagnosis.explanation === SERVER_EXPLANATIONS.timeout.explanation;
  return outOfTime && isChallenge(exercise) ? { ...diagnosis, action: TOO_MANY_STEPS } : diagnosis;
}

function finishedState(exercise: ReviewedExercise, result: LabResultV1): ReviewState {
  const passedCount = result.tests.filter((test) => test.passed).length;
  if (isReviewComplete(exercise, result)) return { kind: 'passed', passedCount };
  if (result.success)
    return { kind: 'partial', passedCount, failure: firstFailure(exercise, result) };
  return { kind: 'error', diagnosis: diagnosisOf(exercise, result) };
}

export function reviewStateOf(
  exercise: ReviewedExercise,
  record: LabRecord,
  running: boolean,
): ReviewState {
  if (running) return { kind: 'running' };
  const result = record.result as LabResultV1 | undefined;
  if (!result) return { kind: 'unrun' };
  if (!isResultCurrent(exercise, record)) return { kind: 'stale' };
  if (result.transportError) return { kind: 'transport-failure', message: result.stderr };
  return finishedState(exercise, result);
}
