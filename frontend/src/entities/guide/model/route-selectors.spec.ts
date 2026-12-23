import { describe, expect, it } from 'vitest';
import curriculum from '../../../../../build/curriculum.json';
import { buildGuide } from './guide-fixture';
import { countCompletedSteps, nextPendingStep, trackSteps } from './route-selectors';
import type { GuideData } from './types';

const guide = curriculum.guide as GuideData;
const rustSteps = trackSteps(guide.tracks.rust);

describe('trackSteps', () => {
  it('lists the twelve Rust steps in the order of their modules', () => {
    expect(rustSteps.map((step) => step.id)).toEqual([
      'rust-first-session',
      'rust-ownership',
      'rust-errors',
      'rust-kv-memory',
      'rust-kv-cli',
      'rust-kv-tests',
      'rust-save',
      'rust-load',
      'rust-measure',
      'rust-protocol',
      'rust-local-server',
      'rust-next-challenge',
    ]);
  });

  it('gives no step for a track without modules', () => {
    expect(trackSteps(buildGuide().tracks.go)).toEqual([]);
  });
});

describe('countCompletedSteps', () => {
  it('counts only the completed steps of the given list', () => {
    expect(
      countCompletedSteps(rustSteps, ['rust-first-session', 'go-save', 'rust-ownership']),
    ).toBe(2);
  });
});

describe('nextPendingStep', () => {
  it('is the first step that is not completed', () => {
    expect(nextPendingStep(rustSteps, ['rust-first-session', 'rust-errors'])?.title).toBe(
      'Seguí el recorrido de un valor',
    );
  });

  it('is undefined when every step is completed', () => {
    expect(
      nextPendingStep(
        rustSteps,
        rustSteps.map((step) => step.id),
      ),
    ).toBeUndefined();
  });
});
