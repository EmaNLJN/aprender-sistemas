import { describe, expect, it } from 'vitest';
import type { LinkQuery } from '../../../shared/config/url-grammar';
import {
  advanceFlow,
  changeSliceView,
  clearFilters,
  clearSelection,
  createLabSession,
  openExerciseSession,
  openLabSession,
  searchFor,
  showMap,
  toggleDueOnly,
  toggleExtraOnly,
  toggleSliceCopy,
  withQuestExplorer,
  chooseLevel,
  type LabSession,
} from './lab-session';

const catalog = {
  exercises: [
    { id: 'rust-01', language: 'rust' },
    { id: 'rust-02', language: 'rust' },
    { id: 'go-01', language: 'go' },
  ],
  byId: new Map([
    ['rust-01', { id: 'rust-01', language: 'rust' }],
    ['rust-02', { id: 'rust-02', language: 'rust' }],
    ['go-01', { id: 'go-01', language: 'go' }],
  ]),
};

function link(values: Partial<LinkQuery> = {}): LinkQuery {
  return {
    exercise: null,
    phase: null,
    missionWorld: null,
    missionWorkshop: null,
    world: null,
    language: null,
    workshop: null,
    part: null,
    ...values,
  };
}

function exploring(): LabSession {
  const session = openExerciseSession(createLabSession(), 'rust-02');
  return {
    ...session,
    phase: 'code',
    filters: { query: 'memoria', dueOnly: true, extraOnly: true, level: 'medium' },
  };
}

describe('openLabSession', () => {
  it('opens the map on the saved selection of the language the first time', () => {
    const session = openLabSession(createLabSession(), 'rust', link(), catalog, 'rust-02');

    expect(session).toMatchObject({ selectedId: 'rust-02', mode: 'map', phase: 'learn' });
  });

  it('falls back to the first exercise of the language without a saved selection', () => {
    expect(openLabSession(createLabSession(), 'go', link(), catalog, null).selectedId).toBe(
      'go-01',
    );
  });

  it('keeps the exercise, the phase and every filter when the language does not change', () => {
    const session = openLabSession(exploring(), 'rust', link(), catalog, 'rust-01');

    expect(session).toMatchObject({
      selectedId: 'rust-02',
      mode: 'exercise',
      phase: 'code',
      filters: { query: 'memoria', dueOnly: true, extraOnly: true, level: 'medium' },
    });
  });

  it('KNOWN DEFECT (spec 021, rareza 1): a language switch clears the search and the due filter, not the level nor the extras', () => {
    const session = openLabSession(exploring(), 'go', link(), catalog, null);

    expect(session).toMatchObject({
      selectedId: 'go-01',
      mode: 'map',
      phase: 'learn',
      filters: { query: '', dueOnly: false, extraOnly: true, level: 'medium' },
    });
  });

  it('a linked exercise of the language opens at its phase and keeps the mission link', () => {
    const session = openLabSession(
      createLabSession(),
      'rust',
      link({
        exercise: 'rust-01',
        phase: 'reflect',
        missionWorld: 'rust-world-1',
        missionWorkshop: '',
      }),
      catalog,
      null,
    );

    expect(session).toMatchObject({
      selectedId: 'rust-01',
      mode: 'exercise',
      phase: 'reflect',
      link: { world: 'rust-world-1', workshop: '' },
    });
  });

  it('an unknown phase opens at learn, and a link of another language is ignored', () => {
    expect(
      openLabSession(
        createLabSession(),
        'rust',
        link({ exercise: 'rust-01', phase: 'x' }),
        catalog,
        null,
      ).phase,
    ).toBe('learn');
    expect(
      openLabSession(createLabSession(), 'rust', link({ exercise: 'go-01' }), catalog, null).mode,
    ).toBe('map');
  });

  it('the map drops the mission link', () => {
    const session = openLabSession(
      createLabSession(),
      'rust',
      link({ missionWorld: 'rust-world-1', missionWorkshop: 'cache' }),
      catalog,
      null,
    );

    expect(session.link).toEqual({ world: null, workshop: null });
  });

  it('KNOWN DEFECT (spec 021, rareza 2): entering by URL keeps the explorers and the visual models', () => {
    const before = withQuestExplorer(advanceFlow(createLabSession()), 'rust-103', {
      notice: 'x',
    } as never);

    const session = openLabSession(before, 'rust', link({ exercise: 'rust-01' }), catalog, null);

    expect(session.visual.flow).toBe(1);
    expect(session.questExplorers.get('rust-103')).toEqual({ notice: 'x' });
  });
});

describe('opening an exercise and going back', () => {
  it('opens at learn and restarts the visual models, the lab explorer and every mission explorer', () => {
    const before = withQuestExplorer(
      changeSliceView(toggleSliceCopy(advanceFlow(exploring()))),
      'rust-103',
      { notice: 'x' } as never,
    );

    const session = openExerciseSession(before, 'rust-01');

    expect(session).toMatchObject({ selectedId: 'rust-01', mode: 'exercise', phase: 'learn' });
    expect(session.visual).toEqual({
      ownership: 'create',
      sliceCopied: false,
      sliceOriginal: 20,
      sliceView: 20,
      flow: 0,
    });
    expect(session.labExplorer.notice).toBe('Elegí qué participante da el primer paso.');
    expect(session.questExplorers.size).toBe(0);
  });

  it('the map keeps the filters and drops the mission link', () => {
    const session = showMap({ ...exploring(), link: { world: 'rust-world-1', workshop: null } });

    expect(session.mode).toBe('map');
    expect(session.link).toEqual({ world: null, workshop: null });
    expect(session.filters.query).toBe('memoria');
  });

  it('«Borrar todo» leaves the map at learn without a selection and keeps the filters', () => {
    const session = clearSelection(exploring());

    expect(session).toMatchObject({ selectedId: null, mode: 'map', phase: 'learn' });
    expect(session.filters.level).toBe('medium');
  });
});

describe('the map filters', () => {
  it('search, level, due and extras change only their own field', () => {
    let session = createLabSession();
    session = searchFor(session, 'slices');
    session = chooseLevel(session, 'expert');
    session = toggleDueOnly(session);
    session = toggleExtraOnly(session);

    expect(session.filters).toEqual({
      query: 'slices',
      level: 'expert',
      dueOnly: true,
      extraOnly: true,
    });
  });

  it('«Ver todos los desafíos» clears the four', () => {
    expect(clearFilters(exploring()).filters).toEqual({
      query: '',
      dueOnly: false,
      extraOnly: false,
      level: 'all',
    });
  });
});

describe('the visual models', () => {
  it('a shared slice moves the original with the view; a copied one does not', () => {
    const shared = changeSliceView(createLabSession()).visual;
    const copied = changeSliceView(toggleSliceCopy(createLabSession())).visual;

    expect([shared.sliceOriginal, shared.sliceView]).toEqual([21, 21]);
    expect([copied.sliceOriginal, copied.sliceView]).toEqual([20, 21]);
  });

  it('the flow goes around three steps', () => {
    const third = advanceFlow(advanceFlow(createLabSession()));

    expect(third.visual.flow).toBe(2);
    expect(advanceFlow(third).visual.flow).toBe(0);
  });
});
