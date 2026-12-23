import type { RouteStore } from '../../../entities/guide';

export const toggleStep: (store: RouteStore, stepId: string) => void = () => {
  throw new Error('not implemented');
};

export const answerQuiz: (store: RouteStore, stepId: string, answer: number) => void = () => {
  throw new Error('not implemented');
};

export const chooseMinutes: (store: RouteStore, minutes: number) => void = () => {
  throw new Error('not implemented');
};
