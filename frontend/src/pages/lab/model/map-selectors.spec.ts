import { describe, expect, it } from 'vitest';
import type { Exercise } from '../../../entities/exercise';
import {
  exerciseNumber,
  isExtraChallenge,
  matchesMapFilters,
  surprisePool,
  todayChallenge,
  topicNumber,
  type MapFilters,
} from './map-selectors';

const NOW = 5000;

function exercise(id: string, stage: number, title = id, level?: Exercise['level']): Exercise {
  const topicId = 'tema';
  return {
    id,
    stage,
    level,
    title,
    topicId,
    topic: 'Tema',
    intro: '',
    why: '',
  } as unknown as Exercise;
}

const FIRST = exercise('r-1', 1, 'Energía del reactor');
const SOLVED = exercise('r-2', 2, 'Contador inmutable');
const DUE = exercise('r-3', 9, 'Préstamos');
const EXTRA = exercise('r-4', 16, 'Un clásico');
const EXERCISES = [FIRST, SOLVED, DUE, EXTRA];
const RECORDS = {
  'r-1': { solvedAt: 10, reviewAt: 9000 },
  'r-2': { solvedAt: 10, reviewAt: 9000 },
  'r-3': { solvedAt: 10, reviewAt: 4000 },
};
const NO_FILTERS: MapFilters = { query: '', dueOnly: false, extraOnly: false, level: 'all' };

describe('isExtraChallenge', () => {
  it('«Clásicos y sistemas» are the stages 16 to 20', () => {
    expect([15, 16, 20, 21].map((stage) => isExtraChallenge({ stage }))).toEqual([
      false,
      true,
      true,
      false,
    ]);
  });
});

describe('matchesMapFilters', () => {
  const visible = (filters: Partial<MapFilters>) =>
    EXERCISES.filter((item) =>
      matchesMapFilters(item, RECORDS, { ...NO_FILTERS, ...filters }, NOW),
    ).map((item) => item.id);

  it('without filters, everything is visible', () => {
    expect(visible({})).toEqual(['r-1', 'r-2', 'r-3', 'r-4']);
  });

  it('«Repasar pendientes» keeps what is due', () => {
    expect(visible({ dueOnly: true })).toEqual(['r-3']);
  });

  it('a level keeps its stages, or the level of the exercise', () => {
    expect(visible({ level: 'beginner' })).toEqual(['r-1', 'r-2']);
    expect(visible({ level: 'advanced' })).toEqual(['r-3']);
  });

  it('the search ignores case and accents', () => {
    expect(visible({ query: 'ENERGIA' })).toEqual(['r-1']);
    expect(visible({ query: 'prestamos' })).toEqual(['r-3']);
  });

  it('«Clásicos y sistemas» keeps the stages 16 to 20', () => {
    expect(visible({ extraOnly: true })).toEqual(['r-4']);
  });
});

describe('todayChallenge', () => {
  it('is the first unsolved one of the level and «Clásicos y sistemas», ignoring the search', () => {
    expect(todayChallenge(EXERCISES, RECORDS, NO_FILTERS, NOW)?.id).toBe('r-4');
  });

  it('when everything is solved, it is the first due one, and else the first one', () => {
    const allSolved = { ...RECORDS, 'r-4': { solvedAt: 10, reviewAt: 9000 } };
    expect(todayChallenge(EXERCISES, allSolved, NO_FILTERS, NOW)?.id).toBe('r-3');
    const nothingDue = { ...allSolved, 'r-3': { solvedAt: 10, reviewAt: 9000 } };
    expect(todayChallenge(EXERCISES, nothingDue, NO_FILTERS, NOW)?.id).toBe('r-1');
  });

  it('with no candidate in the filters, it is the first exercise of the language', () => {
    expect(
      todayChallenge([FIRST, SOLVED], RECORDS, { level: 'expert', extraOnly: false }, NOW)?.id,
    ).toBe('r-1');
  });
});

describe('surprisePool', () => {
  it('prefers the due and the unsolved ones among the filtered', () => {
    expect(surprisePool(EXERCISES, RECORDS, NO_FILTERS, NOW).map((item) => item.id)).toEqual([
      'r-3',
      'r-4',
    ]);
  });

  it('falls back to every filtered one when none is pending', () => {
    expect(
      surprisePool(EXERCISES, RECORDS, { ...NO_FILTERS, level: 'beginner' }, NOW).map(
        (item) => item.id,
      ),
    ).toEqual(['r-1', 'r-2']);
  });

  it('is empty when the filters leave nothing', () => {
    expect(surprisePool(EXERCISES, RECORDS, { ...NO_FILTERS, query: 'zzz' }, NOW)).toEqual([]);
  });
});

const ESSENTIAL = exercise('r-0', 50, 'Leer un ejercicio', 'essentials');
const ESSENTIAL_NEXT = exercise('r-00', 50, 'Devolver un valor', 'essentials');
const WITH_ESSENTIALS = [ESSENTIAL, ESSENTIAL_NEXT, ...EXERCISES];

describe('todayChallenge with Essentials', () => {
  it('suggests the first Essentials exercise to whoever solved nothing', () => {
    expect(todayChallenge(WITH_ESSENTIALS, {}, NO_FILTERS, NOW)?.id).toBe('r-0');
  });

  it('the suggestion leaves Essentials out for whoever solved something else', () => {
    const before = todayChallenge(EXERCISES, RECORDS, NO_FILTERS, NOW)?.id;
    expect(todayChallenge(WITH_ESSENTIALS, RECORDS, NO_FILTERS, NOW)?.id).toBe(before);
    expect(before).toBe('r-4');
  });

  it('goes on with Essentials for whoever only solved Essentials', () => {
    const records = { 'r-0': { solvedAt: 10 } };
    expect(todayChallenge(WITH_ESSENTIALS, records, NO_FILTERS, NOW)?.id).toBe('r-00');
  });

  it('with the Essentials level chosen, suggests within Essentials', () => {
    const records = { 'r-0': { solvedAt: 10 }, 'r-1': { solvedAt: 10 } };
    expect(
      todayChallenge(WITH_ESSENTIALS, records, { ...NO_FILTERS, level: 'essentials' }, NOW)?.id,
    ).toBe('r-00');
  });
});

describe('topicNumber', () => {
  it('numbers the Essentials topics from one and keeps the stage of the others', () => {
    const second = { ...ESSENTIAL_NEXT, id: 'r-01', topicId: 'otro' } as Exercise;
    const list = [ESSENTIAL, second, FIRST, DUE];
    expect(list.map((item) => topicNumber(item, list))).toEqual([1, 2, 1, 9]);
  });
});

describe('exerciseNumber', () => {
  it('counts the Essentials exercises from 01 and keeps the number of the ID in the others', () => {
    const list = [
      exercise('rust-138', 50, 'Uno', 'essentials'),
      exercise('rust-139', 50, 'Dos', 'essentials'),
      exercise('rust-01', 1),
      exercise('rust-137', 27),
    ];
    expect(list.map((item) => exerciseNumber(item, list))).toEqual(['01', '02', '01', '137']);
  });
});

const DIY: Exercise = {
  ...exercise('r-2-0', 54, 'Tu lugar en la fila', 'essentials'),
  topicId: 'rust-essentials-diy-lists',
};
const WITH_DIY = [ESSENTIAL, ESSENTIAL_NEXT, DIY, ...EXERCISES];

describe('DIY, a section of its own', () => {
  const visible = (level: MapFilters['level']) =>
    WITH_DIY.filter((item) => matchesMapFilters(item, {}, { ...NO_FILTERS, level }, NOW)).map(
      (item) => item.id,
    );

  it('shows its exercises in DIY, and no longer in Essentials', () => {
    expect(visible('diy')).toEqual(['r-2-0']);
    expect(visible('essentials')).toEqual(['r-0', 'r-00']);
  });

  it('numbers its topics and its exercises from one', () => {
    expect(topicNumber(DIY, WITH_DIY)).toBe(1);
    expect(exerciseNumber(DIY, WITH_DIY)).toBe('01');
    expect(exerciseNumber(ESSENTIAL_NEXT, WITH_DIY)).toBe('02');
  });

  it('comes after Essentials for whoever starts, and is left out for whoever is beyond', () => {
    const essentialsSolved = { 'r-0': { solvedAt: 10 }, 'r-00': { solvedAt: 10 } };
    expect(todayChallenge(WITH_DIY, essentialsSolved, NO_FILTERS, NOW)?.id).toBe('r-2-0');
    expect(todayChallenge(WITH_DIY, RECORDS, NO_FILTERS, NOW)?.id).toBe('r-4');
  });
});

describe('isExtraChallenge with Essentials', () => {
  it('leaves Essentials out of «Clásicos y sistemas»', () => {
    expect(isExtraChallenge(ESSENTIAL)).toBe(false);
  });
});
