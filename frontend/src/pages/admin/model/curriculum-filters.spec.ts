import { describe, expect, it } from 'vitest';
import { catalogOptions, filterNote } from './curriculum-filters';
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

  it('offers the catalogs of the answer once each, and keeps the chosen one', () => {
    const stats = parseCurriculumStats(
      statsBody(
        curriculumFactory.build({
          catalogs: [
            catalogFactory.build({ catalog: 'lab', language: 'rust' }),
            catalogFactory.build({ catalog: 'lab', language: 'go' }),
            catalogFactory.build({ catalog: 'essentials', language: 'rust' }),
          ],
        }),
      ),
    );
    const catalogs = stats?.data.catalogs ?? [];
    expect(catalogOptions(catalogs, '')).toEqual([
      { value: '', label: 'Todos' },
      { value: 'lab', label: 'Laboratorio' },
      { value: 'essentials', label: 'Esenciales' },
    ]);
    expect(catalogOptions([], 'quests')).toEqual([
      { value: '', label: 'Todos' },
      { value: 'quests', label: 'Campaña' },
    ]);
  });

  it('offers a catalog it does not know by its code', () => {
    expect(catalogOptions([], 'katas')).toEqual([
      { value: '', label: 'Todos' },
      { value: 'katas', label: 'katas' },
    ]);
  });
});
