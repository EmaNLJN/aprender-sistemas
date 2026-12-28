import { describe, expect, it, vi } from 'vitest';
import { ID_TITLES, buildContentTitles, lazyTitles, type TitleSource } from './content-titles';

const SOURCE: TitleSource = {
  essentials: {
    go: [{ id: 'go-138', title: 'Tu primer programa', tests: [], prediction: { options: [] } }],
  },
  lab: {
    rust: [
      {
        id: 'rust-01',
        title: 'La energía del reactor',
        tests: [{ id: 't1', label: 'Tres celdas' }],
        prediction: { options: ['Devuelve 21 siempre', 'No compila', 'Ignora el punto y coma'] },
      },
    ],
  },
  quests: {},
  cores: {},
  campaign: {
    rust: [
      {
        id: 'rust-world-1',
        title: 'Estación del robot',
        checkpoint: { options: ['Al recibir', 'Después', 'Antes'] },
      },
    ],
  },
  workshops: {
    lowlevel: [
      {
        id: 'cache',
        title: 'Una caché que aprende tus visitas',
        prediction: { options: ['A', 'B', 'C'] },
      },
      { id: 'heap', prediction: { options: [] } },
    ],
  },
  guide: {
    resources: [{ id: 'rust-100', title: '100 Exercises to Learn Rust' }],
    tracks: {
      rust: {
        modules: [
          {
            steps: [
              {
                id: 'rust-first-session',
                title: 'Tu primer cambio comprobable',
                quiz: { options: ['Correcto siempre', 'Comprobó la propiedad', 'El más rápido'] },
              },
            ],
          },
        ],
      },
    },
  },
};

describe('the titles of the content', () => {
  it('names exercises, tests, worlds, workshops and the route from the content', () => {
    const titles = buildContentTitles(SOURCE);
    expect(titles.exercise('rust-01')).toBe('La energía del reactor');
    expect(titles.exercise('go-138')).toBe('Tu primer programa');
    expect(titles.test('rust-01', 't1')).toBe('Tres celdas');
    expect(titles.world('rust-world-1')).toBe('Estación del robot');
    expect(titles.workshop('cache')).toBe('Una caché que aprende tus visitas');
    expect(titles.routeItem('step', 'rust-first-session')).toBe('Tu primer cambio comprobable');
    expect(titles.routeItem('milestone', 'rust-memory')).toBe('Un lugar para guardar cosas');
    expect(titles.routeItem('favorite', 'rust-100')).toBe('100 Exercises to Learn Rust');
    expect(titles.option('exercise', 'rust-01', 2)).toBe('Ignora el punto y coma');
    expect(titles.option('world', 'rust-world-1', 1)).toBe('Después');
    expect(titles.option('step', 'rust-first-session', 0)).toBe('Correcto siempre');
  });

  it('falls back to the id, or to «Opción {n}», for what the content does not have', () => {
    const titles = buildContentTitles(SOURCE);
    expect(titles.exercise('rust-999')).toBe('rust-999');
    expect(titles.test('rust-01', 't9')).toBe('t9');
    expect(titles.workshop('heap')).toBe('heap');
    expect(titles.option('exercise', 'rust-01', 5)).toBe('Opción 6');
    expect(ID_TITLES.world('rust-world-1')).toBe('rust-world-1');
    expect(ID_TITLES.option('workshop', 'cache', 0)).toBe('Opción 1');
  });

  it('reads the content only when a title is first needed, and once', () => {
    const source = vi.fn(() => SOURCE);
    const read = lazyTitles(source);
    expect(source).not.toHaveBeenCalled();
    expect(read().exercise('rust-01')).toBe('La energía del reactor');
    expect(read().world('rust-world-1')).toBe('Estación del robot');
    expect(source).toHaveBeenCalledOnce();
  });
});
