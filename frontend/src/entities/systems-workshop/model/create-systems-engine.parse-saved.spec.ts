import { afterEach, describe, expect, it } from 'vitest';
import { bindProgressStorage } from '../../../shared/lib/progress-storage';
import { SYSTEMS_PROGRESS_KEY, createSystemsEngine } from '..';
import type { SystemsConfig } from './types';

function smallConfig(): SystemsConfig {
  const workshops = ['alpha', 'beta'].map((id, index) => ({
    id,
    title: id,
    model: id,
    objectives: ['a', 'b', 'c'].map((goal) => ({ id: goal, label: goal, why: 'Observable' })),
    steps: Array.from({ length: 4 }, (_, step) => ({
      title: `Stage ${step}`,
      task: 'Implement',
      why: 'Reason',
      done: 'Criterion',
    })),
    prediction: {
      question: 'Which invariant?',
      options: ['A', 'B', 'C'],
      answer: 1,
      explanation: 'Because B.',
    },
    code: { rust: `rust-${113 + index}`, go: `go-${113 + index}` },
  }));
  const exercises = workshops.flatMap((workshop) =>
    (['rust', 'go'] as const).map((language) => ({
      id: workshop.code[language],
      language,
      tests: ['t1', 't2', 't3'].map((id) => ({ id })),
    })),
  );
  return { workshops, exercises, models: { alpha: {}, beta: {} } };
}

const RAW = {
  version: 1,
  records: {
    'rust:alpha': {
      observed: ['a'],
      code: false,
      predicted: true,
      answer: 1,
      steps: [0, 2],
      note: 'Nota A',
    },
    'go:zzz': { observed: [], code: true, predicted: false, answer: null, steps: [], note: '' },
  },
};

afterEach(() => bindProgressStorage(null));

describe('parseSaved', () => {
  it('gives what the engine loads from a key with the same text (http-d1b.md §3.3)', () => {
    const items = new Map([[SYSTEMS_PROGRESS_KEY, JSON.stringify(RAW)]]);
    bindProgressStorage({
      storage: {
        getItem: (key) => items.get(key) ?? null,
        setItem: () => undefined,
        removeItem: () => undefined,
      },
      persistence: () => 'browser',
    });
    const loaded = createSystemsEngine();
    loaded.init(smallConfig());
    const parser = createSystemsEngine();
    parser.init(smallConfig());
    expect(parser.parseSaved(RAW).state).toEqual(loaded.exportState());
  });
});
