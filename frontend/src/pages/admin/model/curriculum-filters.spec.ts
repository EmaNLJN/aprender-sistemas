import { describe, expect, it } from 'vitest';
import { catalogOptions, filterNote, withCatalogsOf } from './curriculum-filters';
import { parseCurriculumStats } from './parse-usage';
import { catalogFactory, curriculumFactory, statsBody } from './usage.factory';

const NONE = { catalog: '', language: '', level: '' } as const;

describe('the filters of the exercises', () => {
  it('says nothing without filters', () => {
    expect(filterNote('catalogs', NONE)).toBeUndefined();
  });

  it('names the filters that apply to each table', () => {
    const all = { catalog: 'lab', language: 'rust', level: 'beginner' } as const;
    expect(filterNote('catalogs', all)).toBe('Filtrada por catálogo, lenguaje y nivel.');
    expect(filterNote('exercises', { ...all, level: '' })).toBe(
      'Filtrada por catálogo y lenguaje.',
    );
    expect(filterNote('worlds', all)).toBe('Filtrada por lenguaje y nivel.');
    expect(filterNote('workshops', { ...NONE, catalog: 'lab' })).toBe(
      'Los filtros elegidos no cambian esta tabla.',
    );
    expect(filterNote('route', { ...NONE, language: 'go' })).toBe(
      'Los filtros elegidos no cambian esta tabla.',
    );
  });

  it('offers each catalog it has seen once, in the order they came, named like the menu', () => {
    const answerWith = (...codes: string[]) =>
      parseCurriculumStats(
        statsBody(
          curriculumFactory.build({
            catalogs: codes.map((catalog) => catalogFactory.build({ catalog })),
          }),
        ),
      )?.data.catalogs ?? [];
    const every = withCatalogsOf([], answerWith('essentials', 'lab', 'lab', 'quests', 'cores'));
    expect(catalogOptions(every)).toEqual([
      { value: '', label: 'Todos' },
      { value: 'essentials', label: 'Esenciales' },
      { value: 'lab', label: 'Laboratorio' },
      { value: 'quests', label: 'Campaña' },
      { value: 'cores', label: 'Sistemas' },
    ]);
    expect(withCatalogsOf(every, answerWith('quests'))).toEqual(every);
    expect(withCatalogsOf(every, answerWith('katas')).at(-1)).toBe('katas');
  });

  it('offers a catalog it does not know by its code', () => {
    expect(catalogOptions(['katas']).at(-1)).toEqual({ value: 'katas', label: 'katas' });
  });
});
