import { describe, expect, it } from 'vitest';
import { sortExercises } from './exercise-order';
import { parseCurriculumStats } from './parse-usage';
import { curriculumFactory, exerciseFactory, statsBody } from './usage.factory';

function rows() {
  const stats = parseCurriculumStats(
    statsBody(
      curriculumFactory.build({
        exercises: [
          exerciseFactory.build({
            exerciseId: 'a',
            studentsStarted: 4,
            solved: { server: 1, imported: 1 },
            attempts: { passed: 2, failed: 3, compileError: 0, runtimeError: 0, timeout: 0 },
            help: { assisted: 1, solutionSeen: 1, hintsRevealed: [] },
          }),
          exerciseFactory.build({ exerciseId: 'b' }),
          exerciseFactory.build({
            exerciseId: 'c',
            studentsStarted: 2,
            solved: { server: 2, imported: 0 },
          }),
          exerciseFactory.build({
            exerciseId: 'd',
            studentsStarted: 5,
            solved: { server: 0, imported: 1 },
            attempts: { passed: 0, failed: 2, compileError: 2, runtimeError: 1, timeout: 0 },
            help: { assisted: 2, solutionSeen: 0, hintsRevealed: [] },
          }),
        ],
      }),
    ),
  );
  return stats?.data.exercises ?? [];
}

function ids(order: Parameters<typeof sortExercises>[1]): string[] {
  return sortExercises(rows(), order).map((exercise) => exercise.exerciseId);
}

describe('the order of the exercises', () => {
  it('keeps the order of the catalog by default', () => {
    expect(ids('catalog')).toEqual(['a', 'b', 'c', 'd']);
  });

  it('puts the least solved first and the ones nobody started last', () => {
    // a 2/4 = 0,5; b nadie; c 2/2 = 1; d 1/5 = 0,2
    expect(ids('least-solved')).toEqual(['d', 'a', 'c', 'b']);
  });

  it('puts the most failed attempts first', () => {
    // a 3; b 0; c 0; d 5: b y c conservan su orden
    expect(ids('most-failed')).toEqual(['d', 'a', 'b', 'c']);
  });

  it('puts the most help first and the ones nobody started last', () => {
    // a (1 + 1)/4 = 0,5; b nadie; c 0/2 = 0; d 2/5 = 0,4
    expect(ids('most-help')).toEqual(['a', 'd', 'c', 'b']);
  });
});
