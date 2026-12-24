import { afterEach, describe, expect, it } from 'vitest';
import { bindProgressStorage } from '../../../shared/lib/progress-storage';
import { CAMPAIGN_PROGRESS_KEY, createCampaignEngine } from '..';
import type { CampaignConfig, CampaignWorldDefinition } from './types';

const LEVELS = ['beginner', 'medium', 'advanced', 'expert'] as const;

function worldsFor(language: 'rust' | 'go'): CampaignWorldDefinition[] {
  return LEVELS.map((level, index) => ({
    id: `${language}-world-${index + 1}`,
    level,
    title: `${language} world ${index + 1}`,
    badge: `Badge ${index + 1}`,
    trainingIds: [1, 2, 3].map((n) => `${language}-${index * 6 + n}`),
    challengeIds: [4, 5, 6].map((n) => `${language}-${index * 6 + n}`),
    bossId: `${language}-${index * 6 + 6}`,
    checkpoint: {
      question: 'Why?',
      options: ['Because of a rule', 'By chance'],
      answer: 0,
      explanation: 'The rule keeps the contract.',
    },
  }));
}

function smallConfig(): CampaignConfig {
  const exercises = (['rust', 'go'] as const).flatMap((language) =>
    Array.from({ length: 25 }, (_, index) => ({
      id: `${language}-${index + 1}`,
      language,
      title: `${language} exercise ${index + 1}`,
      tests: ['t1', 't2', 't3'].map((id) => ({ id })),
    })),
  );
  return { exercises, worlds: { rust: worldsFor('rust'), go: worldsFor('go') } };
}

const RAW = {
  version: 1,
  seals: {
    'rust-1': { code: true, prediction: false, assisted: false },
    'rust-999': { code: true, prediction: true, assisted: true },
  },
  checkpoints: {
    'rust-world-1': { passed: true, lastAnswer: 0 },
    'gone-world': { passed: true, lastAnswer: 1 },
  },
};

afterEach(() => bindProgressStorage(null));

describe('parseSaved', () => {
  it('gives what the engine loads from a key with the same text (http-d1b.md §3.3)', () => {
    const items = new Map([[CAMPAIGN_PROGRESS_KEY, JSON.stringify(RAW)]]);
    bindProgressStorage({
      storage: {
        getItem: (key) => items.get(key) ?? null,
        setItem: () => undefined,
        removeItem: () => undefined,
      },
      persistence: () => 'browser',
    });
    const loaded = createCampaignEngine();
    loaded.init(smallConfig());
    const parser = createCampaignEngine();
    parser.init(smallConfig());
    expect(parser.parseSaved(RAW).state).toEqual(loaded.exportState());
  });
});
