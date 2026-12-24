import type { Operation, OperationBody, OperationType } from './operations';
import type { ProgressAreas } from './server-rows';

type Covers = {
  [T in OperationType]: (
    areas: ProgressAreas,
    body: Extract<OperationBody, { type: T }>,
    since: (rowAt: string | null | undefined) => boolean,
  ) => boolean;
};

const exerciseOf = (areas: ProgressAreas, exerciseId: string) =>
  areas.exercises.find((row) => row.exerciseId === exerciseId);

const workshopOf = (areas: ProgressAreas, workshopId: string, language: string) =>
  areas.workshops.progress.find(
    (row) => row.workshopId === workshopId && row.language === language,
  );

// Whether the copy already holds what an operation says: a field dated since it, or a flag it gives.
const COVERS: Covers = {
  'exercise.prediction': (areas, { exerciseId, correct }, since) => {
    const row = exerciseOf(areas, exerciseId);
    return since(row?.prediction?.at) && (!correct || row?.predictionCorrect.value === true);
  },
  'exercise.assist': (areas, { exerciseId, assisted, solutionSeen }) => {
    const row = exerciseOf(areas, exerciseId);
    return (!assisted || row?.assisted === true) && (!solutionSeen || row?.solutionSeen === true);
  },
  'exercise.hints': (areas, { exerciseId, revealed }) =>
    (exerciseOf(areas, exerciseId)?.hintsRevealed ?? 0) >= revealed,
  'exercise.reflection': (areas, { exerciseId }, since) =>
    since(exerciseOf(areas, exerciseId)?.reflection?.at),
  'exercise.customTest': (areas, { exerciseId }, since) =>
    since(exerciseOf(areas, exerciseId)?.customTest?.at),
  'exercise.review': (areas, { exerciseId }, since) =>
    since(exerciseOf(areas, exerciseId)?.review?.at),
  'exercise.draft': (areas, { exerciseId }, since) =>
    since(areas.drafts.find((row) => row.exerciseId === exerciseId)?.at),
  'checkpoint.answer': (areas, { worldId, passed }, since) => {
    const row = areas.campaign.checkpoints.find((candidate) => candidate.worldId === worldId);
    return since(row?.lastAnswer?.at) && (!passed || row?.passed === true);
  },
  'workshop.prediction': (areas, { workshopId, language, correct }, since) => {
    const row = workshopOf(areas, workshopId, language);
    return since(row?.answer?.at) && (!correct || row?.predictionCorrect.value === true);
  },
  'workshop.note': (areas, { workshopId, language }, since) =>
    since(workshopOf(areas, workshopId, language)?.note?.at),
  'workshop.objective': (areas, { workshopId, language, objectiveKey }) =>
    areas.workshops.objectives.some(
      (row) =>
        row.workshopId === workshopId &&
        row.language === language &&
        row.objectiveKey === objectiveKey,
    ),
  'workshop.step': (areas, { workshopId, language, stepKey }, since) =>
    since(
      areas.workshops.steps.find(
        (row) =>
          row.workshopId === workshopId && row.language === language && row.stepKey === stepKey,
      )?.at,
    ),
  'route.mark': (areas, { kind, itemKey }, since) =>
    since(areas.route.marks.find((row) => row.kind === kind && row.itemKey === itemKey)?.at),
  'route.quiz': (areas, { stepId }, since) =>
    since(areas.route.quiz.find((row) => row.stepId === stepId)?.at),
  'route.note': (areas, { language, field }, since) =>
    since(areas.route.notes.find((row) => row.language === language && row.field === field)?.at),
  'preference.set': (areas, { name }, since) => {
    const preferences = areas.preferences;
    if (name === 'labSelectedRust') return since(preferences?.labSelected.rust?.at);
    if (name === 'labSelectedGo') return since(preferences?.labSelected.go?.at);
    return since(preferences?.[name]?.at);
  },
};

export function coveredByRows(
  operation: Operation,
  areas: ProgressAreas,
  clockOffsetMs: number,
): boolean {
  const at = Date.parse(operation.at) + clockOffsetMs;
  const since = (rowAt: string | null | undefined): boolean =>
    typeof rowAt === 'string' && Date.parse(rowAt) >= at;
  const covers = COVERS[operation.type] as (
    rows: ProgressAreas,
    body: OperationBody,
    dated: typeof since,
  ) => boolean;
  return covers(areas, operation, since);
}
