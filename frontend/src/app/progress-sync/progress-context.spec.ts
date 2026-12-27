import { describe, expect, it } from 'vitest';
import { blankSnapshot } from '../../features/progress-sync';
import type { Content } from '../content/content';
import { createProgressContext } from './progress-context';

const content = {
  lab: { rust: [{ id: 'rust-01', starter: 'fn main() {}', prediction: { answer: 2 } }], go: [] },
  quests: { rust: [], go: [] },
  cores: { lowlevel: [], infra: [], play: [], pc: [] },
  campaign: {
    rust: [
      {
        id: 'rust-world-1',
        trainingIds: ['rust-01'],
        challengeIds: [],
        bossId: 'rust-02',
        checkpoint: { answer: 1 },
      },
    ],
    go: [],
  },
  workshops: {
    lowlevel: [
      {
        id: 'ws-cache',
        code: { rust: 'rust-01', go: 'go-01' },
        objectives: [{ id: 'hit' }],
        steps: [{ id: 'e1' }, { id: 'e2' }],
        prediction: { answer: 0 },
      },
    ],
    infra: [],
    play: [],
    pc: [],
  },
  guide: {
    resources: [{ id: 'book' }],
    tracks: { rust: { modules: [{ steps: [{ id: 'rust-1-1' }] }] }, go: { modules: [] } },
    sources: [],
  },
  atlas: { rust: [], go: [] },
  essentials: {
    rust: [{ id: 'rust-138', starter: 'fn main() {}', prediction: { answer: 1 } }],
    go: [],
  },
} as unknown as Content;

describe('createProgressContext', () => {
  const context = createProgressContext(content, 'v', blankSnapshot, ['rust-memory']);

  it('knows the published references and translates step keys both ways', () => {
    expect([context.knowsExercise('rust-01'), context.knowsExercise('rust-99')]).toEqual([
      true,
      false,
    ]);
    expect([context.knowsCampaignMission('rust-02'), context.knowsWorld('rust-world-1')]).toEqual([
      true,
      true,
    ]);
    expect([context.knowsGuideStep('rust-1-1'), context.knowsGuideResource('book')]).toEqual([
      true,
      true,
    ]);
    expect([
      context.stepKeyAt('ws-cache', 'go', 1),
      context.stepPositionOf('ws-cache', 'rust', 'e2'),
    ]).toEqual(['e2', 1]);
    expect(context.knowsObjective('ws-cache', 'rust', 'hit')).toBe(true);
    expect([context.knowsMilestone('rust-memory'), context.knowsMilestone('memory')]).toEqual([
      true,
      false,
    ]);
  });

  it('knows the Essentials exercises and grades them like any other', () => {
    expect(context.knowsExercise('rust-138')).toBe(true);
    expect(context.predictionAnswerOf('rust-138')).toBe(1);
    expect(context.starterHashOf('rust-138')).toBe(context.starterHashOf('rust-01'));
  });

  it('says which workshops take an exercise as their code', () => {
    expect(context.workshopsBuiltOn('go-01')).toEqual([{ workshopId: 'ws-cache', language: 'go' }]);
    expect(context.workshopsBuiltOn('rust-02')).toEqual([]);
  });

  it('hashes the starter as tools/content does, and grades with the published answers', () => {
    // sha256 of the UTF-8 of '"fn main() {}"', computed with Node's crypto when planning.
    expect(context.starterHashOf('rust-01')).toBe(
      'e287c4962f0fd1c2228c1cdc51085f5a8b526e148fd22a5a5dd8683d11f0a13d',
    );
    expect([
      context.predictionAnswerOf('rust-01'),
      context.checkpointAnswerOf('rust-world-1'),
      context.workshopAnswerOf('ws-cache', 'go'),
    ]).toEqual([2, 1, 0]);
  });
});
