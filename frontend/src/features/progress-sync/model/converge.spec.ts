import { describe, expect, it } from 'vitest';
import { applyOperations } from './converge';
import { diffArea } from './diff-progress';
import type { Operation } from './operations';
import { blankSnapshot, progressContext } from './progress-context.fixture';
import { AREA_NAMES, type ProgressSnapshot } from './progress-snapshot';

const AT = '2026-10-28T12:00:00.000Z';
const REVIEWED = Date.UTC(2026, 9, 28);

function studied(): ProgressSnapshot {
  const state = blankSnapshot();
  state.route = {
    ...state.route,
    language: 'go',
    minutes: 45,
    completed: ['rust-1-1'],
    milestones: ['rust-memory'],
    favorites: ['book'],
    quizAnswers: { 'rust-1-2': 1 },
    notes: { rust: { learned: 'Préstamos', next: '' }, go: { learned: '', next: 'Canales' } },
  };
  state.lab.selected = { rust: 'rust-02', go: 'go-01' };
  state.lab.records['rust-01'] = {
    prediction: 2,
    predictionCorrect: true,
    assisted: true,
    solutionSeen: true,
    hints: 2,
    reflection: 'Idea',
    customTest: 'uno()',
    draft: 'fn a() {}',
    confidence: 'confident',
    reviewedAt: REVIEWED,
    reviewAt: REVIEWED + 86_400_000,
  };
  state.campaign.checkpoints['rust-world-1'] = { passed: true, lastAnswer: 1 };
  state.systems.records['rust:ws-cache'] = {
    observed: ['hit'],
    code: false,
    predicted: true,
    answer: 0,
    steps: [1],
    note: 'Nota',
  };
  return state;
}

function changesBetween(before: ProgressSnapshot, after: ProgressSnapshot): Operation[] {
  return AREA_NAMES.flatMap((area) => diffArea(area, before, after, progressContext)).map(
    (body, index) => ({ ...body, id: `op-${index}`, at: AT }),
  );
}

describe('applyOperations', () => {
  it.each([
    { from: 'a blank state to a studied one', before: blankSnapshot, after: studied },
    {
      from: 'a studied state to one with things taken back',
      before: studied,
      after: () => {
        const state = studied();
        state.route.completed = [];
        state.route.favorites = [];
        state.systems.records['rust:ws-cache'].steps = [];
        delete state.lab.records['rust-01'].draft;
        return state;
      },
    },
  ])('gives back what diffArea took from $from', ({ before, after }) => {
    const operations = changesBetween(before(), after());

    expect(applyOperations(before(), operations, progressContext)).toEqual(after());
  });

  it('leaves out what the published content does not know, and touches nothing it was given', () => {
    const given = blankSnapshot();
    const operations: Operation[] = [
      { id: 'a', at: AT, type: 'exercise.hints', exerciseId: 'rust-99', revealed: 1 },
      { id: 'b', at: AT, type: 'route.mark', kind: 'step', itemKey: 'rust-9', marked: true },
      { id: 'c', at: AT, type: 'route.mark', kind: 'step', itemKey: 'rust-1-1', marked: true },
    ];

    const next = applyOperations(given, operations, progressContext);

    expect(next.lab.records).toEqual({});
    expect(next.route.completed).toEqual(['rust-1-1']);
    expect(given.route.completed).toEqual([]);
  });
});
