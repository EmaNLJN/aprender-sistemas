import { describe, expect, it } from 'vitest';
import { filterResources, type LibraryFilters } from './filter-resources';
import { guideResourceFactory } from './guide-resource.factory';

const rustExercises = guideResourceFactory.build({
  id: 'rust-100',
  title: '100 Exercises to Learn Rust',
  languages: ['rust'],
  category: 'ejercicios',
  format: 'Ejercicios con pruebas · Inglés',
});
const rustRover = guideResourceFactory.build({
  id: 'rust-rover',
  languages: ['rust'],
  category: 'ejercicios',
  cost: 'mixto',
  description: 'Los mismos ejercicios dentro del IDE.',
});
const context7 = guideResourceFactory.build({
  id: 'context7',
  title: 'Context7',
  languages: ['both'],
  category: 'herramientas',
  cost: 'mixto',
});
const tourOfGo = guideResourceFactory.build({
  id: 'go-tour',
  title: 'A Tour of Go',
  languages: ['go'],
  category: 'ejercicios',
  format: 'Lecciones ejecutables en el navegador · Inglés',
  caveat: 'No hace falta completar todo de una vez.',
});
const goTests = guideResourceFactory.build({
  id: 'go-tests',
  languages: ['go'],
  category: 'lectura',
  why: 'Escribí la prueba antes que el código.',
});
const twoLanguages = guideResourceFactory.build({
  id: 'pair',
  languages: ['rust', 'go'],
  category: 'proyectos',
});
const CATALOG = [rustExercises, rustRover, context7, tourOfGo, goTests, twoLanguages];
const EVERY_ID = ['rust-100', 'rust-rover', 'context7', 'go-tour', 'go-tests', 'pair'];

const NO_FILTERS: LibraryFilters = {
  query: '',
  language: 'all',
  cost: 'all',
  category: 'all',
  favoritesOnly: false,
};

const idsFor = (filters: Partial<LibraryFilters>, favorites: string[] = []) =>
  filterResources(CATALOG, { ...NO_FILTERS, ...filters }, favorites).map((resource) => resource.id);

describe('the search', () => {
  it('without filters keeps every resource in the received order', () => {
    expect(idsFor({})).toEqual(EVERY_ID);
  });

  it('matches the whole query as a substring, not word by word', () => {
    expect(idsFor({ query: 'tour of' })).toEqual(['go-tour']);
    expect(idsFor({ query: 'of tour' })).toEqual([]);
  });

  it('ignores accents and case and trims the query', () => {
    expect(idsFor({ query: 'EJÉRCICIOS' })).toEqual(['rust-100', 'rust-rover']);
    expect(idsFor({ query: '  ejercicios ' })).toEqual(['rust-100', 'rust-rover']);
  });

  it('does not filter with an empty query or one of only spaces', () => {
    expect(idsFor({ query: '' })).toEqual(EVERY_ID);
    expect(idsFor({ query: '   ' })).toEqual(EVERY_ID);
  });

  it('looks at the title, the description, the why, the format and the language ids', () => {
    expect(idsFor({ query: 'tour' })).toEqual(['go-tour']);
    expect(idsFor({ query: 'mismos ejercicios' })).toEqual(['rust-rover']);
    expect(idsFor({ query: 'prueba antes' })).toEqual(['go-tests']);
    expect(idsFor({ query: 'navegador' })).toEqual(['go-tour']);
    expect(idsFor({ query: 'both' })).toEqual(['context7']);
  });

  it('does not look at the access, the type, the caveat, the url or the id', () => {
    expect(idsFor({ query: 'gratis' })).toEqual([]);
    expect(idsFor({ query: 'mixto' })).toEqual([]);
    expect(idsFor({ query: 'herramientas' })).toEqual([]);
    expect(idsFor({ query: 'completar' })).toEqual([]);
    expect(idsFor({ query: 'example.test' })).toEqual([]);
    expect(idsFor({ query: 'rust-rover' })).toEqual([]);
  });
});

describe('language, access and type', () => {
  it('lets a language through the resources that list it or list both', () => {
    expect(idsFor({ language: 'rust' })).toEqual(['rust-100', 'rust-rover', 'context7', 'pair']);
    expect(idsFor({ language: 'go' })).toEqual(['context7', 'go-tour', 'go-tests', 'pair']);
  });

  it('compares the access and the type by equality', () => {
    expect(idsFor({ cost: 'mixto' })).toEqual(['rust-rover', 'context7']);
    expect(idsFor({ category: 'lectura' })).toEqual(['go-tests']);
  });

  it('combines the five criteria with and', () => {
    expect(idsFor({ language: 'go', cost: 'mixto' })).toEqual(['context7']);
    expect(idsFor({ query: 'tour of', language: 'go', cost: 'gratis' })).toEqual(['go-tour']);
    expect(idsFor({ language: 'rust', category: 'ejercicios', cost: 'gratis' })).toEqual([
      'rust-100',
    ]);
  });
});

describe('favorites only', () => {
  it('keeps the saved ids in the order of the resources', () => {
    expect(idsFor({ favoritesOnly: true }, ['go-tour', 'rust-100'])).toEqual([
      'rust-100',
      'go-tour',
    ]);
    expect(idsFor({ favoritesOnly: true }, [])).toEqual([]);
  });

  it('ignores the favorites when the criterion is off', () => {
    expect(idsFor({ favoritesOnly: false }, ['go-tour'])).toEqual(EVERY_ID);
  });
});
