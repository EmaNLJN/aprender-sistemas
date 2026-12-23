import type {
  GuideData,
  GuideLanguage,
  GuideModule,
  GuideResource,
  GuideStep,
} from '../../../entities/guide';

export const LESSON_COMPLETED_NOTICE = 'Un paso más. Dejá una nota para tu próxima sesión.';
export const LESSON_REOPENED_NOTICE = 'Paso disponible para volver a practicar.';

export interface QuizFeedback {
  correct: boolean;
  text: string;
}

export const languageName: (language: GuideLanguage) => string = () => {
  throw new Error('not implemented');
};

export const defaultOpenModule: (
  modules: readonly GuideModule[],
  completed: readonly string[],
) => number = () => {
  throw new Error('not implemented');
};

export const nextStepLabel: (
  steps: readonly GuideStep[],
  next: GuideStep | undefined,
) => string = () => {
  throw new Error('not implemented');
};

export const findStep: (guide: GuideData, stepId: string) => GuideStep | undefined = () => {
  throw new Error('not implemented');
};

export const lessonResources: (
  step: GuideStep,
  resources: readonly GuideResource[],
) => GuideResource[] = () => {
  throw new Error('not implemented');
};

export const quizFeedback: (
  step: GuideStep,
  answer: number | undefined,
) => QuizFeedback | undefined = () => {
  throw new Error('not implemented');
};
