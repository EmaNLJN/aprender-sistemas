import { cloneJson } from '../../../shared/lib/clone-json';
import { knowsMark, MARK_LISTS, recordOf, workshopRecordOf } from './apply-rows';
import type { Operation, OperationBody, OperationType } from './operations';
import type { ProgressContext, ProgressSnapshot } from './progress-snapshot';

type Appliers = {
  [T in OperationType]: (
    snapshot: ProgressSnapshot,
    operation: Extract<OperationBody, { type: T }>,
    context: ProgressContext,
  ) => void;
};

function withItem<V>(list: readonly V[], item: V, present: boolean): V[] {
  const others = list.filter((other) => other !== item);
  return present ? [...others, item] : others;
}

// The inverse of `diffArea`: what each operation says the student did, written back into v1.
const APPLIERS: Appliers = {
  'exercise.prediction': ({ lab }, { exerciseId, answer, correct }, context) => {
    if (!context.knowsExercise(exerciseId)) return;
    const record = recordOf(lab, exerciseId);
    record.prediction = answer;
    if (correct) record.predictionCorrect = true;
  },
  'exercise.assist': ({ lab }, { exerciseId, assisted, solutionSeen }, context) => {
    if (!context.knowsExercise(exerciseId)) return;
    const record = recordOf(lab, exerciseId);
    if (assisted) record.assisted = true;
    if (solutionSeen) record.solutionSeen = true;
  },
  'exercise.hints': ({ lab }, { exerciseId, revealed }, context) => {
    if (!context.knowsExercise(exerciseId)) return;
    const record = recordOf(lab, exerciseId);
    record.hints = Math.max(typeof record.hints === 'number' ? record.hints : 0, revealed);
  },
  'exercise.reflection': ({ lab }, { exerciseId, text }, context) => {
    if (context.knowsExercise(exerciseId)) recordOf(lab, exerciseId).reflection = text;
  },
  'exercise.customTest': ({ lab }, { exerciseId, text }, context) => {
    if (context.knowsExercise(exerciseId)) recordOf(lab, exerciseId).customTest = text;
  },
  'exercise.review': ({ lab }, operation, context) => {
    if (!context.knowsExercise(operation.exerciseId)) return;
    Object.assign(recordOf(lab, operation.exerciseId), {
      confidence: operation.confidence,
      reviewedAt: Date.parse(operation.reviewedAt),
      reviewAt: Date.parse(operation.reviewDueAt),
    });
  },
  'exercise.draft': ({ lab }, { exerciseId, code }, context) => {
    if (!context.knowsExercise(exerciseId)) return;
    if (code === null) delete lab.records[exerciseId]?.draft;
    else recordOf(lab, exerciseId).draft = code;
  },
  'checkpoint.answer': ({ campaign }, { worldId, answer, passed }, context) => {
    if (!context.knowsWorld(worldId)) return;
    const before = campaign.checkpoints[worldId]?.passed === true;
    campaign.checkpoints[worldId] = { passed: before || passed, lastAnswer: answer };
  },
  'workshop.prediction': ({ systems }, operation, context) => {
    const { workshopId, language, answer, correct } = operation;
    if (!context.knowsWorkshop(workshopId, language)) return;
    const record = workshopRecordOf(systems, language, workshopId);
    record.answer = answer;
    record.predicted ||= correct;
  },
  'workshop.note': ({ systems }, { workshopId, language, text }, context) => {
    if (context.knowsWorkshop(workshopId, language))
      workshopRecordOf(systems, language, workshopId).note = text;
  },
  'workshop.objective': ({ systems }, { workshopId, language, objectiveKey }, context) => {
    if (!context.knowsObjective(workshopId, language, objectiveKey)) return;
    const record = workshopRecordOf(systems, language, workshopId);
    record.observed = withItem(record.observed, objectiveKey, true);
  },
  'workshop.step': ({ systems }, { workshopId, language, stepKey, marked }, context) => {
    const position = context.stepPositionOf(workshopId, language, stepKey);
    if (position === null) return;
    const record = workshopRecordOf(systems, language, workshopId);
    record.steps = withItem(record.steps, position, marked);
  },
  'route.mark': ({ route }, { kind, itemKey, marked }, context) => {
    const list = MARK_LISTS[kind];
    if (knowsMark(context, kind, itemKey)) route[list] = withItem(route[list], itemKey, marked);
  },
  'route.quiz': ({ route }, { stepId, answer }, context) => {
    if (context.knowsGuideStep(stepId)) route.quizAnswers[stepId] = answer;
  },
  'route.note': ({ route }, { language, field, body }) => {
    route.notes[language][field] = body;
  },
  'preference.set': (snapshot, operation) => {
    if (operation.name === 'routeLanguage') snapshot.route.language = operation.value;
    else if (operation.name === 'focusMinutes') snapshot.route.minutes = operation.value;
    else
      snapshot.lab.selected[operation.name === 'labSelectedRust' ? 'rust' : 'go'] = operation.value;
  },
};

export function applyOperations(
  snapshot: ProgressSnapshot,
  operations: readonly Operation[],
  context: ProgressContext,
): ProgressSnapshot {
  const next = cloneJson(snapshot);
  for (const operation of operations) {
    const apply = APPLIERS[operation.type] as (
      state: ProgressSnapshot,
      body: OperationBody,
      content: ProgressContext,
    ) => void;
    apply(next, operation, context);
  }
  return next;
}
