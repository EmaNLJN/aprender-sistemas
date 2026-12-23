import type { GuideStep, GuideTrack } from './types';

export const trackSteps: (track: GuideTrack) => GuideStep[] = () => {
  throw new Error('not implemented');
};

export const countCompletedSteps: (
  steps: readonly GuideStep[],
  completed: readonly string[],
) => number = () => {
  throw new Error('not implemented');
};

export const nextPendingStep: (
  steps: readonly GuideStep[],
  completed: readonly string[],
) => GuideStep | undefined = () => {
  throw new Error('not implemented');
};
