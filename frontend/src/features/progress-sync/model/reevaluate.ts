import type { OperationBody } from './operations';
import type { ProgressContext } from './progress-snapshot';
import type { ProgressAreas } from './server-rows';

// FR-007 and FR-064: a stale_content answer was stored by its clock without its flag. Graded again
// with the published content, it goes back to the queue only if it now earns the flag.
export function reevaluate(
  operation: OperationBody,
  context: ProgressContext,
): OperationBody | null {
  const contentVersion = context.contentVersion;
  switch (operation.type) {
    case 'exercise.prediction': {
      const correct = context.predictionAnswerOf(operation.exerciseId) === operation.answer;
      const { exerciseId, answer } = operation;
      return correct ? { type: operation.type, exerciseId, answer, correct, contentVersion } : null;
    }
    case 'checkpoint.answer': {
      const passed = context.checkpointAnswerOf(operation.worldId) === operation.answer;
      const { worldId, answer } = operation;
      return passed ? { type: operation.type, worldId, answer, passed, contentVersion } : null;
    }
    case 'workshop.prediction': {
      const { workshopId, language, answer } = operation;
      const correct = context.workshopAnswerOf(workshopId, language) === answer;
      return correct
        ? {
            type: operation.type,
            workshopId,
            language,
            answer,
            correct,
            contentVersion,
          }
        : null;
    }
    default:
      return null;
  }
}

// The answers the server stored without their flag, as the rows tell them: nothing else has to
// remember them until this document has the content to grade them with.
export function unflaggedAnswers(areas: ProgressAreas): OperationBody[] {
  const ungraded = { contentVersion: '' };
  return [
    ...areas.exercises.flatMap(({ exerciseId, prediction, predictionCorrect }) => {
      if (prediction === null || predictionCorrect.value) return [];
      const { answer } = prediction;
      const type = 'exercise.prediction';
      return [{ ...ungraded, type, exerciseId, answer, correct: false } as const];
    }),
    ...areas.campaign.checkpoints.flatMap(({ worldId, lastAnswer, passed }) => {
      if (lastAnswer === null || passed) return [];
      const type = 'checkpoint.answer';
      return [{ ...ungraded, type, worldId, answer: lastAnswer.value, passed } as const];
    }),
    ...areas.workshops.progress.flatMap(({ workshopId, language, answer, predictionCorrect }) => {
      if (answer === null || predictionCorrect.value) return [];
      const type = 'workshop.prediction';
      const where = { workshopId, language, answer: answer.value };
      return [{ ...ungraded, ...where, type, correct: false } as const];
    }),
  ];
}
