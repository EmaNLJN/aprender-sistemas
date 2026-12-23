import {
  trackSteps,
  type GuideData,
  type GuideLanguage,
  type GuideModule,
  type GuideResource,
  type GuideStep,
} from '../../../entities/guide';

export const LESSON_COMPLETED_NOTICE = 'Un paso más. Dejá una nota para tu próxima sesión.';
export const LESSON_REOPENED_NOTICE = 'Paso disponible para volver a practicar.';

export interface QuizFeedback {
  correct: boolean;
  text: string;
}

const LANGUAGE_NAMES: Record<GuideLanguage, string> = { rust: 'Rust', go: 'Go' };

export function languageName(language: GuideLanguage): string {
  return LANGUAGE_NAMES[language];
}

export function defaultOpenModule(
  modules: readonly GuideModule[],
  completed: readonly string[],
): number {
  const firstPending = modules.findIndex((module) =>
    module.steps.some((step) => !completed.includes(step.id)),
  );
  return firstPending === -1 ? modules.length - 1 : firstPending;
}

export function nextStepLabel(steps: readonly GuideStep[], next: GuideStep | undefined): string {
  if (!next) return 'TU SIGUIENTE EXPERIMENTO';
  const position = String(steps.indexOf(next) + 1).padStart(2, '0');
  return `TU PRÓXIMO PASO · ${position} / ${steps.length}`;
}

export function findStep(guide: GuideData, stepId: string): GuideStep | undefined {
  return Object.values(guide.tracks)
    .flatMap((track) => trackSteps(track))
    .find((step) => step.id === stepId);
}

export function lessonResources(
  step: GuideStep,
  resources: readonly GuideResource[],
): GuideResource[] {
  return step.resourceIds
    .map((resourceId) => resources.find((resource) => resource.id === resourceId))
    .filter((resource): resource is GuideResource => resource !== undefined);
}

export function quizFeedback(
  step: GuideStep,
  answer: number | undefined,
): QuizFeedback | undefined {
  if (answer === undefined) return undefined;
  const correct = answer === step.quiz.answer;
  const opening = correct ? 'Bien pensado. ' : 'Revisemos la idea. ';
  return { correct, text: `${opening}${step.quiz.explanation}` };
}
