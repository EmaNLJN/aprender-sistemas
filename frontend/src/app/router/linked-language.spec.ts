import { describe, expect, it } from 'vitest';
import type { GuideLanguage } from '../../entities/guide';
import { linkedLanguage, type LinkedLanguageCatalog } from './linked-language';

const EXERCISES: Record<string, GuideLanguage> = { 'rust-02': 'rust', 'go-113': 'go' };

const catalog: LinkedLanguageCatalog = {
  worlds: {
    rust: [{ id: 'rust-world-1' }, { id: 'shared-world' }],
    go: [{ id: 'go-world-1' }, { id: 'shared-world' }],
  },
  exerciseLanguage: (id) => EXERCISES[id],
};

describe('linkedLanguage', () => {
  it('takes a valid lenguaje on #sistemas', () => {
    expect(linkedLanguage('sistemas', '?lenguaje=go', catalog)).toBe('go');
    expect(linkedLanguage('sistemas', '?lenguaje=rust&taller=cache', catalog)).toBe('rust');
  });

  it('ignores an invalid or absent lenguaje on #sistemas', () => {
    expect(linkedLanguage('sistemas', '?lenguaje=python', catalog)).toBeNull();
    expect(linkedLanguage('sistemas', '', catalog)).toBeNull();
  });

  it('takes the language of the world on #campana', () => {
    expect(linkedLanguage('campana', '?mundo=go-world-1', catalog)).toBe('go');
    expect(linkedLanguage('campana', '?mundo=rust-world-1', catalog)).toBe('rust');
  });

  it('lets Go win when the world is in both languages', () => {
    expect(linkedLanguage('campana', '?mundo=shared-world', catalog)).toBe('go');
  });

  it('ignores an unknown or absent world on #campana', () => {
    expect(linkedLanguage('campana', '?mundo=nada', catalog)).toBeNull();
    expect(linkedLanguage('campana', '', catalog)).toBeNull();
  });

  it('takes the language of the exercise on #laboratorio', () => {
    expect(linkedLanguage('laboratorio', '?ejercicio=go-113&paso=code', catalog)).toBe('go');
    expect(linkedLanguage('laboratorio', '?ejercicio=rust-02&paso=learn', catalog)).toBe('rust');
  });

  it('ignores an unknown or absent exercise on #laboratorio', () => {
    expect(linkedLanguage('laboratorio', '?ejercicio=nada', catalog)).toBeNull();
    expect(linkedLanguage('laboratorio', '?paso=code', catalog)).toBeNull();
  });

  it('ignores the query on every other view', () => {
    expect(linkedLanguage('biblioteca', '?lenguaje=go', catalog)).toBeNull();
    expect(linkedLanguage('recorrido', '?mundo=go-world-1', catalog)).toBeNull();
    expect(linkedLanguage('atlas', '?ejercicio=go-113', catalog)).toBeNull();
  });
});
