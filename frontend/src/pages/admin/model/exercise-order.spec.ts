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
            help: { assisted: 1, solutionSeen: 1, hintsRevealed: [{ hints: 1, students: 1 }] },
          }),
          exerciseFactory.build({ exerciseId: 'b' }),
          exerciseFactory.build({
            exerciseId: 'c',
            studentsStarted: 2,
            solved: { server: 2, imported: 0 },
            help: { assisted: 0, solutionSeen: 0, hintsRevealed: [] },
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
    // a 2/4 = 0.5; b nobody; c 2/2 = 1; d 1/5 = 0.2
    expect(ids('least-solved')).toEqual(['d', 'a', 'c', 'b']);
  });

  it('puts the most failed attempts first', () => {
    // a 3; b 0; c 0; d 5: b and c keep their order
    expect(ids('most-failed')).toEqual(['d', 'a', 'b', 'c']);
  });

  it('puts the most help first and the ones nobody started last', () => {
    // Who saw the solution is assisted too: a 1/4 = 0.25; b nobody; c 0/2 = 0; d 2/5 = 0.4
    expect(ids('most-help')).toEqual(['d', 'a', 'c', 'b']);
  });

  it('breaks a tie in the help with who asked for hints', () => {
    const helped = (exerciseId: string, students: number) =>
      exerciseFactory.build({
        exerciseId,
        studentsStarted: 10,
        help: { assisted: 0, solutionSeen: 0, hintsRevealed: [{ hints: 3, students }] },
      });
    const stats = parseCurriculumStats(
      statsBody(curriculumFactory.build({ exercises: [helped('none', 0), helped('all', 10)] })),
    );
    const sorted = sortExercises(stats?.data.exercises ?? [], 'most-help');
    expect(sorted.map((exercise) => exercise.exerciseId)).toEqual(['all', 'none']);
  });
});
