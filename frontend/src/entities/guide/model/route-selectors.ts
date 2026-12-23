import type { GuideStep, GuideTrack } from './types';

export function trackSteps(track: GuideTrack): GuideStep[] {
  return track.modules.flatMap((module) => module.steps);
}

export function countCompletedSteps(
  steps: readonly GuideStep[],
  completed: readonly string[],
): number {
  return steps.filter((step) => completed.includes(step.id)).length;
}

export function nextPendingStep(
  steps: readonly GuideStep[],
  completed: readonly string[],
): GuideStep | undefined {
  return steps.find((step) => !completed.includes(step.id));
}
