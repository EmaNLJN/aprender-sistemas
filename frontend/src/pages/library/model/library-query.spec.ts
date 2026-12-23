import { createLoader, createSerializer } from 'nuqs';
import { describe, expect, it } from 'vitest';
import { libraryFilterOptions, libraryFilterParsers } from './library-query';

const DEFAULTS = {
  query: '',
  language: 'all',
  cost: 'all',
  category: 'all',
  favoritesOnly: false,
} as const;
const load = createLoader(libraryFilterParsers, { urlKeys: libraryFilterOptions.urlKeys });
const serialize = createSerializer(libraryFilterParsers, { urlKeys: libraryFilterOptions.urlKeys });
const read = (query: string) => load(new URLSearchParams(query));

describe('reading the library form', () => {
  it('reads the worked example of the spec', () => {
    expect(read('?buscar=tour+of&en=go&acceso=gratis')).toEqual({
      ...DEFAULTS,
      query: 'tour of',
      language: 'go',
      cost: 'gratis',
    });
  });

  it('reads an unknown value as the default', () => {
    expect(read('?tipo=zzz&en=python&acceso=caro&favoritos=1')).toEqual(DEFAULTS);
  });

  it('lets the first of a repeated key win', () => {
    expect(read('?tipo=lectura&tipo=proyectos').category).toBe('lectura');
  });

  it('ignores foreign keys, lenguaje included', () => {
    expect(read('?basura=1&lenguaje=go&taller=cache')).toEqual(DEFAULTS);
  });

  it('reads favoritos=true in any case', () => {
    expect(read('?favoritos=TRUE').favoritesOnly).toBe(true);
  });
});

describe('writing the library form', () => {
  it('writes nothing for the defaults', () => {
    expect(serialize(DEFAULTS)).toBe('');
  });

  it('writes only what differs from the default, with the keys of the grammar', () => {
    expect(serialize({ category: 'lectura', favoritesOnly: true })).toBe(
      '?tipo=lectura&favoritos=true',
    );
  });

  it('encodes the characters that would break the query and reads them back', () => {
    expect(serialize({ query: 'a&b #c%+' })).toBe('?buscar=a%26b+%23c%25%2B');
    expect(read('?buscar=a%26b+%23c%25%2B').query).toBe('a&b #c%+');
  });

  it('keeps a query of only spaces (D1, option A)', () => {
    expect(serialize({ query: '   ' })).toBe('?buscar=+++');
  });
});
