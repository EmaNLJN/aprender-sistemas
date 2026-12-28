import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { OnUrlUpdateFunction } from 'nuqs/adapters/testing';
import { describe, expect, it, vi } from 'vitest';
import type { GuideData, GuideResource, RouteProgressV1 } from '../../../entities/guide';
import type { StorageLike } from '../../../shared/lib/versioned-storage';
import { guideResourceFactory } from '../model/guide-resource.factory';

const KEY = 'taller-learning-v1';
const RUST_EXERCISES = guideResourceFactory.build({
  id: 'rust-100',
  title: '100 Exercises to Learn Rust',
  languages: ['rust'],
  category: 'ejercicios',
  featured: true,
});
const TOUR_OF_GO = guideResourceFactory.build({
  id: 'go-tour',
  title: 'A Tour of Go',
  languages: ['go'],
  category: 'ejercicios',
});
const CONTEXT7 = guideResourceFactory.build({
  id: 'context7',
  title: 'Context7',
  languages: ['both'],
  category: 'herramientas',
  cost: 'mixto',
});
const RESOURCES = [RUST_EXERCISES, TOUR_OF_GO, CONTEXT7];

interface RecordingStorage extends StorageLike {
  items: Map<string, string>;
  writes: string[];
}

function memoryStorage(initial: Record<string, string>): RecordingStorage {
  const items = new Map(Object.entries(initial));
  const writes: string[] = [];
  return {
    items,
    writes,
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => {
      writes.push(key);
      items.set(key, value);
    },
    removeItem: (key) => void items.delete(key),
  };
}

function savedRoute(favorites: string[], minutes = 25): string {
  return JSON.stringify({
    version: 1,
    language: 'rust',
    completed: [],
    milestones: [],
    favorites,
    quizAnswers: {},
    notes: { rust: { learned: '', next: '' }, go: { learned: '', next: '' } },
    minutes,
  });
}

function guideWith(resources: GuideResource[]): GuideData {
  return {
    resources,
    tracks: {
      rust: { title: 'Rust', description: '', modules: [] },
      go: { title: 'Go', description: '', modules: [] },
    },
    sources: [],
  };
}

interface RenderOptions {
  favorites?: string[];
  search?: string;
  resources?: GuideResource[];
}

async function renderLibrary({
  favorites = [],
  search = '',
  resources = RESOURCES,
}: RenderOptions = {}) {
  vi.resetModules();
  const { routeStore } = await import('../../../entities/guide');
  const { default: LibraryPage } = await import('./LibraryPage');
  const { withNuqsTestingAdapter } = await import('nuqs/adapters/testing');
  const storage = memoryStorage({ [KEY]: savedRoute(favorites) });
  routeStore.open(guideWith(resources), { storage });
  const user = userEvent.setup();
  render(<LibraryPage resources={resources} />, {
    wrapper: withNuqsTestingAdapter({ searchParams: search, hasMemory: true }),
  });
  return { user, routeStore, storage };
}

const search = () => screen.getByRole('searchbox', { name: 'Buscar recursos' });
const titles = () =>
  screen
    .queryAllByRole('article')
    .map((article) => within(article).getByRole('heading', { level: 2 }).textContent);

describe('what the library shows', () => {
  it('opens with its title and the drawing of its shelf', async () => {
    await renderLibrary();

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Tu propio estante');
    expect(
      screen.getByRole('img', {
        name: 'Una fila de libros de colores, y una persona sentada sobre una pila',
      }),
    ).toBeInTheDocument();
  });

  it('lists the resources in the received order and counts them', async () => {
    await renderLibrary();

    expect(titles()).toEqual(['100 Exercises to Learn Rust', 'A Tour of Go', 'Context7']);
    expect(screen.getByRole('status')).toHaveTextContent(
      '3 de 3 recursos · abrí cada uno a tu ritmo',
    );
  });

  it('shows 0 de 0 and the empty state without resources', async () => {
    await renderLibrary({ resources: [] });

    expect(screen.getByRole('status')).toHaveTextContent(
      '0 de 0 recursos · abrí cada uno a tu ritmo',
    );
    expect(
      screen.getByRole('heading', { level: 2, name: 'Ningún recurso con esos filtros.' }),
    ).toBeInTheDocument();
  });

  it('draws the pills, the star and the link of a card', async () => {
    await renderLibrary();
    const card = screen.getAllByRole('article')[0];

    expect(within(card).getByText('Rust')).toBeInTheDocument();
    expect(within(card).getByText('Gratis')).toBeInTheDocument();
    expect(within(card).getByText('Elegido para vos')).toHaveClass('library-featured');
    expect(
      within(card).getByRole('button', {
        name: 'Guardar en favoritos: 100 Exercises to Learn Rust',
      }),
    ).toHaveAttribute('aria-pressed', 'false');
    const link = within(card).getByRole('link', { name: 'Explorar recurso' });
    expect(link).toHaveAttribute('href', RUST_EXERCISES.url);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(within(screen.getAllByRole('article')[2]).getByText('Go + Rust')).toBeInTheDocument();
    expect(within(card).getByText('Motivo de prueba.')).toHaveClass('library-fit');
    expect(within(card).getByText('Antes de empezar').closest('details')).toHaveTextContent(
      'Advertencia de prueba.',
    );
  });
});

describe('the filters', () => {
  it('filter while typing and keep what was typed', async () => {
    const { user } = await renderLibrary();

    await user.type(search(), 'tour of');

    expect(search()).toHaveValue('tour of');
    expect(titles()).toEqual(['A Tour of Go']);
    expect(screen.getByRole('status')).toHaveTextContent(
      '1 de 3 recursos · abrí cada uno a tu ritmo',
    );
  });

  it('filter by language, access, type and favorites', async () => {
    const { user } = await renderLibrary({ favorites: ['context7'] });
    const language = screen.getByRole('combobox', { name: 'Filtrar por lenguaje' });
    const cost = screen.getByRole('combobox', { name: 'Filtrar por acceso' });

    await user.selectOptions(language, 'go');
    expect(titles()).toEqual(['A Tour of Go', 'Context7']);
    await user.selectOptions(cost, 'mixto');
    expect(titles()).toEqual(['Context7']);
    await user.selectOptions(language, 'all');
    await user.selectOptions(cost, 'all');

    await user.click(screen.getByRole('button', { name: 'Ejercicios' }));
    expect(screen.getByRole('button', { name: 'Ejercicios' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Todos' })).toHaveAttribute('aria-pressed', 'false');
    expect(titles()).toEqual(['100 Exercises to Learn Rust', 'A Tour of Go']);
    await user.click(screen.getByRole('button', { name: 'Todos' }));

    await user.click(screen.getByRole('checkbox', { name: 'Solo mis favoritos' }));
    expect(titles()).toEqual(['Context7']);
  });

  it('Limpiar filtros resets the five criteria and leaves the focus on the search', async () => {
    const { user } = await renderLibrary({
      search: '?buscar=zzz&en=go&acceso=mixto&tipo=lectura&favoritos=true',
    });

    await user.click(screen.getByRole('button', { name: 'Limpiar filtros' }));

    expect(titles()).toHaveLength(3);
    expect(search()).toHaveValue('');
    expect(screen.getByRole('combobox', { name: 'Filtrar por lenguaje' })).toHaveValue('all');
    expect(screen.getByRole('combobox', { name: 'Filtrar por acceso' })).toHaveValue('all');
    expect(screen.getByRole('button', { name: 'Todos' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('checkbox', { name: 'Solo mis favoritos' })).not.toBeChecked();
    expect(search()).toHaveFocus();
  });

  it('keep the same status node while filtering and clearing', async () => {
    const { user } = await renderLibrary();
    const status = screen.getByRole('status');

    await user.type(search(), 'zzz');
    await user.click(screen.getByRole('button', { name: 'Limpiar filtros' }));

    expect(screen.getByRole('status')).toBe(status);
    expect(status).toHaveAttribute('aria-live', 'polite');
  });

  it('keep an open detail open while its card stays visible', async () => {
    const { user } = await renderLibrary();
    const card = screen.getAllByRole('article')[1];
    const details = within(card).getByText('Antes de empezar').closest('details');
    expect(details).not.toBeNull();
    details!.open = true;

    await user.type(search(), 'go');
    await user.click(
      within(card).getByRole('button', { name: 'Guardar en favoritos: A Tour of Go' }),
    );

    expect(details!.open).toBe(true);
    expect(details!.isConnected).toBe(true);
  });
});

describe('the favorites', () => {
  it('a star saves once and changes its name, its state and its glyph', async () => {
    const { user, storage, routeStore } = await renderLibrary({ favorites: ['rust-100'] });

    await user.click(screen.getByRole('button', { name: 'Guardar en favoritos: A Tour of Go' }));

    const star = screen.getByRole('button', { name: 'Quitar de favoritos: A Tour of Go' });
    expect(star).toHaveAttribute('aria-pressed', 'true');
    expect(star).toHaveTextContent('★');
    expect(storage.writes).toEqual([KEY]);
    expect(routeStore.getProgress().favorites).toEqual(['rust-100', 'go-tour']);
  });

  it('shows what another consumer saves, a reset and an import, without a copy', async () => {
    const { routeStore } = await renderLibrary();

    act(() => {
      routeStore.getProgress().favorites.push('context7');
      routeStore.save();
    });
    expect(
      screen.getByRole('button', { name: 'Quitar de favoritos: Context7' }),
    ).toBeInTheDocument();

    act(() => {
      routeStore.reset();
    });
    expect(
      screen.getByRole('button', { name: 'Guardar en favoritos: Context7' }),
    ).toBeInTheDocument();

    act(() => {
      routeStore.applyImport({
        state: JSON.parse(savedRoute(['go-tour'])) as RouteProgressV1,
        lossy: false,
      });
    });
    expect(
      screen.getByRole('button', { name: 'Quitar de favoritos: A Tour of Go' }),
    ).toBeInTheDocument();
  });

  it('shows the merged favorites when another tab saved in between', async () => {
    const { user, storage } = await renderLibrary({ favorites: ['rust-100'] });
    storage.items.set(KEY, savedRoute(['rust-100', 'context7']));

    await user.click(screen.getByRole('button', { name: 'Guardar en favoritos: A Tour of Go' }));

    expect(
      screen.getByRole('button', { name: 'Quitar de favoritos: 100 Exercises to Learn Rust' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Quitar de favoritos: A Tour of Go' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Quitar de favoritos: Context7' }),
    ).toBeInTheDocument();
  });

  it('a change of the progress does not reset the filters', async () => {
    const { user, routeStore } = await renderLibrary();
    await user.type(search(), 'go');

    act(() => {
      routeStore.getProgress().favorites.push('context7');
      routeStore.save();
    });

    expect(search()).toHaveValue('go');
  });
});

describe('the focus after a star', () => {
  it('stays on the star while its card stays visible', async () => {
    const { user } = await renderLibrary();

    await user.click(screen.getByRole('button', { name: 'Guardar en favoritos: A Tour of Go' }));

    expect(screen.getByRole('button', { name: 'Quitar de favoritos: A Tour of Go' })).toHaveFocus();
  });

  it('moves to the star of the card that takes the place of the removed favorite', async () => {
    const { user } = await renderLibrary({
      favorites: ['rust-100', 'go-tour', 'context7'],
      search: '?favoritos=true',
    });

    await user.click(
      screen.getByRole('button', { name: 'Quitar de favoritos: 100 Exercises to Learn Rust' }),
    );

    expect(titles()).toEqual(['A Tour of Go', 'Context7']);
    expect(screen.getByRole('button', { name: 'Quitar de favoritos: A Tour of Go' })).toHaveFocus();
  });

  it('moves to the previous star when the removed favorite was the last one', async () => {
    const { user } = await renderLibrary({
      favorites: ['rust-100', 'go-tour', 'context7'],
      search: '?favoritos=true',
    });

    await user.click(screen.getByRole('button', { name: 'Quitar de favoritos: Context7' }));

    expect(screen.getByRole('button', { name: 'Quitar de favoritos: A Tour of Go' })).toHaveFocus();
  });

  it('moves to Limpiar filtros when no favorite is left', async () => {
    const { user } = await renderLibrary({
      favorites: ['go-tour'],
      search: '?favoritos=true',
    });

    await user.click(screen.getByRole('button', { name: 'Quitar de favoritos: A Tour of Go' }));

    expect(screen.getByRole('button', { name: 'Limpiar filtros' })).toHaveFocus();
  });

  it('stays on the star when the other tab brings the favorite back, so a second Enter removes that one', async () => {
    const { user, storage, routeStore } = await renderLibrary({
      favorites: ['rust-100', 'go-tour'],
      search: '?favoritos=true',
    });
    storage.items.set(KEY, savedRoute(['rust-100', 'go-tour'], 45));
    const star = screen.getByRole('button', {
      name: 'Quitar de favoritos: 100 Exercises to Learn Rust',
    });
    star.focus();

    await user.keyboard('{Enter}');
    expect(star).toHaveFocus();
    await user.keyboard('{Enter}');

    expect(routeStore.getProgress().favorites).toEqual(['go-tour']);
  });

  it('moves to the favorite the other tab saved when the last one is removed', async () => {
    const { user, storage } = await renderLibrary({
      favorites: ['go-tour'],
      search: '?favoritos=true',
    });
    storage.items.set(KEY, savedRoute(['context7']));

    await user.click(screen.getByRole('button', { name: 'Quitar de favoritos: A Tour of Go' }));

    expect(screen.getByRole('button', { name: 'Quitar de favoritos: Context7' })).toHaveFocus();
  });

  it('reaches the star even when the click does not focus it, as in Safari', async () => {
    await renderLibrary();

    screen.getByRole('button', { name: 'Guardar en favoritos: A Tour of Go' }).click();

    expect(screen.getByRole('button', { name: 'Quitar de favoritos: A Tour of Go' })).toHaveFocus();
  });
});

async function renderLibraryAt(search: string) {
  vi.resetModules();
  const { routeStore } = await import('../../../entities/guide');
  const { default: LibraryPage } = await import('./LibraryPage');
  const { withNuqsTestingAdapter } = await import('nuqs/adapters/testing');
  routeStore.open(guideWith(RESOURCES), { storage: memoryStorage({ [KEY]: savedRoute([]) }) });
  const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
  const user = userEvent.setup();
  render(<LibraryPage resources={RESOURCES} />, {
    wrapper: withNuqsTestingAdapter({ searchParams: search, onUrlUpdate, hasMemory: true }),
  });
  return { user, onUrlUpdate };
}

describe('the filters in the URL', () => {
  it('applies the query it opens with', async () => {
    await renderLibraryAt('?buscar=tour+of&en=go');

    expect(search()).toHaveValue('tour of');
    expect(screen.getByRole('combobox', { name: 'Filtrar por lenguaje' })).toHaveValue('go');
    expect(titles()).toEqual(['A Tour of Go']);
  });

  it('writes each change to the query with replace', async () => {
    const { user, onUrlUpdate } = await renderLibraryAt('');

    await user.click(screen.getByRole('button', { name: 'Lectura' }));

    const event = onUrlUpdate.mock.calls.at(-1)?.[0];
    expect(event?.queryString).toBe('?tipo=lectura');
    expect(event?.options.history).toBe('replace');
  });

  it('writes the five criteria, each with its key', async () => {
    const { user, onUrlUpdate } = await renderLibraryAt('');

    await user.type(search(), 'go');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Filtrar por lenguaje' }), 'go');
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Filtrar por acceso' }),
      'gratis',
    );
    await user.click(screen.getByRole('button', { name: 'Ejercicios' }));
    await user.click(screen.getByRole('checkbox', { name: 'Solo mis favoritos' }));

    expect(onUrlUpdate.mock.calls.at(-1)?.[0].queryString).toBe(
      '?buscar=go&en=go&acceso=gratis&tipo=ejercicios&favoritos=true',
    );
  });

  it('removes a filter from the query when it goes back to its default', async () => {
    const { user, onUrlUpdate } = await renderLibraryAt('?tipo=lectura');

    await user.click(screen.getByRole('button', { name: 'Todos' }));

    expect(onUrlUpdate.mock.calls.at(-1)?.[0].queryString).toBe('');
  });

  it('Limpiar filtros clears its keys and keeps foreign ones', async () => {
    const { user, onUrlUpdate } = await renderLibraryAt('?buscar=zzz&basura=1');

    await user.click(screen.getByRole('button', { name: 'Limpiar filtros' }));

    expect(onUrlUpdate.mock.calls.at(-1)?.[0].queryString).toBe('?basura=1');
  });

  it('reads an unknown value as the default', async () => {
    await renderLibraryAt('?tipo=zzz');

    expect(screen.getByRole('button', { name: 'Todos' })).toHaveAttribute('aria-pressed', 'true');
    expect(titles()).toHaveLength(3);
  });
});
