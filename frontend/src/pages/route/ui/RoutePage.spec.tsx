import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import curriculum from '../../../../../build/curriculum.json';
import { createRouteStore, type GuideData, type RouteStore } from '../../../entities/guide';
import type { StorageLike } from '../../../shared/lib/versioned-storage';
import { focusTimer } from '../model/focus-timer';
import RoutePage from './RoutePage';

const KEY = 'taller-learning-v1';
const guide = curriculum.guide as GuideData;

interface RecordingStorage extends StorageLike {
  items: Map<string, string>;
  writes: string[];
}

function recordingStorage(initial: Record<string, string> = {}): RecordingStorage {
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

function savedRoute(overrides: Record<string, unknown> = {}): Record<string, string> {
  return {
    [KEY]: JSON.stringify({
      version: 1,
      language: 'rust',
      completed: [],
      milestones: [],
      favorites: [],
      quizAnswers: {},
      notes: { rust: { learned: '', next: '' }, go: { learned: '', next: '' } },
      minutes: 25,
      ...overrides,
    }),
  };
}

function openStore(storage: StorageLike): RouteStore {
  const store = createRouteStore();
  store.open(guide, { storage });
  return store;
}

interface PageOptions {
  language?: 'rust' | 'go';
  notify?: (message: string) => void;
  guideData?: GuideData;
}

function renderPage(store: RouteStore, options: PageOptions = {}) {
  return render(
    <RoutePage
      guide={options.guideData ?? guide}
      language={options.language ?? 'rust'}
      notify={options.notify ?? vi.fn()}
      store={store}
    />,
  );
}

// The sentence of the hero that says where the student is.
function heroStep(): HTMLElement {
  return document.querySelector<HTMLElement>('.route-step')!;
}

function moduleTitled(title: string): HTMLDetailsElement {
  const module = screen.getByText(title, { selector: 'strong' }).closest('details');
  if (!module) throw new Error(`missing module ${title}`);
  return module;
}

// setTimeout stays real: Testing Library and user-event wait on it between events.
function useFocusClock(): void {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
  vi.setSystemTime(new Date('2026-10-05T15:00:00.000Z'));
}

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
});

afterEach(() => {
  vi.restoreAllMocks();
  focusTimer.reset();
  vi.useRealTimers();
});

describe('the steps', () => {
  it('shows the next step, the counters, the staircase and the four modules open', () => {
    renderPage(openStore(recordingStorage()));
    const card = screen.getByRole('region', { name: 'Sesión de hoy' });
    expect(heroStep()).toHaveTextContent(
      'Vas por el escalón 1 de 12: Tu primer cambio comprobable.',
    );
    expect(
      within(card).getByRole('img', { name: /La persona está en el escalón 1\.$/ }),
    ).toBeInTheDocument();
    expect(screen.getByText('0 de 12 completados')).toBeInTheDocument();
    expect(screen.getByText(/4 etapas, 12 sesiones a tu ritmo/)).toBeInTheDocument();
    expect(moduleTitled('Ganá confianza con el compilador').open).toBe(true);
    expect(moduleTitled('Construí tu almacén clave-valor').open).toBe(true);
  });

  it('with every step done the person stands at the door of the tower', () => {
    const steps = guide.tracks.rust.modules.flatMap((module) => module.steps);
    renderPage(
      openStore(recordingStorage(savedRoute({ completed: steps.map((item) => item.id) }))),
    );

    expect(screen.getByRole('img', { name: /en la puerta de la torre\.$/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Continuar mi proyecto' })).toBeInTheDocument();
  });

  it('checks a step with one write, moves the card and keeps the focus on the checkbox', async () => {
    const user = userEvent.setup();
    const storage = recordingStorage();
    const store = openStore(storage);
    renderPage(store);
    const checkbox = screen.getByRole('checkbox', {
      name: 'Marcar como completado: Tu primer cambio comprobable',
    });

    await user.click(checkbox);

    expect(storage.writes).toEqual([KEY]);
    expect(store.changes.getState().revision).toBe(1);
    expect(checkbox).toBeChecked();
    expect(checkbox).toHaveFocus();
    expect(heroStep()).toHaveTextContent('Vas por el escalón 2 de 12:');
    expect(screen.getByText('1 de 12 completados')).toBeInTheDocument();
  });

  it('keeps an unchecked step when the store is opened again', async () => {
    const user = userEvent.setup();
    const storage = recordingStorage(
      savedRoute({ language: 'go', completed: ['rust-ownership', 'go-save'] }),
    );
    renderPage(openStore(storage), { language: 'go' });

    await user.click(
      screen.getByRole('checkbox', {
        name: 'Marcar como completado: Escribí un archivo que puedas leer',
      }),
    );

    expect(openStore(storage).getProgress().completed).toEqual(['rust-ownership']);
  });

  it('leaves the modules as the student left them after an action of the page', async () => {
    const user = userEvent.setup();
    renderPage(openStore(recordingStorage()));
    const first = moduleTitled('Ganá confianza con el compilador');
    const second = moduleTitled('Construí tu almacén clave-valor');
    first.open = false;
    second.open = false;

    await user.click(
      screen.getByRole('checkbox', {
        name: 'Marcar como completado: Guardá y recuperá dos valores',
      }),
    );

    expect(screen.getByText('1 de 12 completados')).toBeInTheDocument();
    expect(first.open).toBe(false);
    expect(second.open).toBe(false);
  });

  it('keeps the module open when its last pending step is checked', async () => {
    const user = userEvent.setup();
    renderPage(
      openStore(
        recordingStorage(savedRoute({ completed: ['rust-first-session', 'rust-ownership'] })),
      ),
    );

    await user.click(
      screen.getByRole('checkbox', {
        name: 'Marcar como completado: Tratamiento de entradas inválidas',
      }),
    );

    expect(moduleTitled('Ganá confianza con el compilador').open).toBe(true);
    expect(moduleTitled('Construí tu almacén clave-valor').open).toBe(true);
  });

  it('shows what another consumer saved and what a reset leaves', () => {
    const store = openStore(recordingStorage());
    renderPage(store);

    act(() => {
      store.getProgress().completed.push('rust-first-session');
      store.save();
    });
    expect(screen.getByText('1 de 12 completados')).toBeInTheDocument();

    act(() => {
      store.reset();
    });
    expect(screen.getByText('0 de 12 completados')).toBeInTheDocument();
  });

  it('shows the text of the guide as text, never as markup', () => {
    const hostile = structuredClone(guide);
    hostile.tracks.rust.modules[0].steps[0].title = '<img src=x onerror=alert(1)>';
    renderPage(openStore(recordingStorage()), { guideData: hostile });
    expect(
      screen.getByRole('checkbox', {
        name: 'Marcar como completado: <img src=x onerror=alert(1)>',
      }),
    ).toBeInTheDocument();
    expect(document.querySelector('img')).toBeNull();
  });
});

describe('the lesson', () => {
  it('opens under body, answers with one write and shows the feedback', async () => {
    const user = userEvent.setup();
    const storage = recordingStorage();
    const store = openStore(storage);
    renderPage(store);

    await user.click(screen.getByRole('button', { name: 'Empezar esta sesión' }));
    const dialog = screen.getByRole('dialog', { name: 'Tu primer cambio comprobable' });
    expect(dialog.parentElement).toBe(document.body);
    expect(within(dialog).getByText('Rust · una sesión orientativa')).toBeInTheDocument();
    // Mounted before the answer: a live region that appears already written may not be announced.
    const feedback = within(dialog).getByRole('status');
    expect(feedback).toHaveAttribute('id', 'quiz-feedback');
    expect(feedback).toHaveAttribute('aria-live', 'polite');
    expect(feedback).toBeEmptyDOMElement();

    await user.click(
      within(dialog).getByRole('button', {
        name: /Ese caso comprobó la propiedad expresada por el test\.$/,
      }),
    );

    expect(storage.writes).toEqual([KEY]);
    expect(store.getProgress().quizAnswers).toEqual({ 'rust-first-session': 1 });
    expect(within(dialog).getByRole('button', { name: /Ese caso comprobó/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(dialog).getByRole('status')).toBe(feedback);
    expect(feedback).toHaveTextContent(
      'Bien pensado. Un test verifica un caso y sus condiciones. Todavía pueden faltar entradas, propiedades y comportamientos por cubrir.',
    );
  });

  it('completes with one write, closes, announces and returns the focus to the card', async () => {
    const user = userEvent.setup();
    const notify = vi.fn();
    const storage = recordingStorage();
    renderPage(openStore(storage), { notify });
    const start = screen.getByRole('button', { name: 'Empezar esta sesión' });

    await user.click(start);
    await user.click(screen.getByRole('button', { name: 'Marcar como hecho' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(storage.writes).toEqual([KEY]);
    expect(notify).toHaveBeenCalledWith('Un paso más. Dejá una nota para tu próxima sesión.');
    expect(
      screen.getByRole('checkbox', {
        name: 'Marcar como completado: Tu primer cambio comprobable',
      }),
    ).toBeChecked();
    expect(heroStep()).toHaveTextContent('Vas por el escalón 2 de 12:');
    expect(start).toHaveFocus();
  });

  it('reopens a completed lesson, marks the step pending and announces it', async () => {
    const user = userEvent.setup();
    const notify = vi.fn();
    const storage = recordingStorage(savedRoute({ completed: ['rust-first-session'] }));
    renderPage(openStore(storage), { notify });

    await user.click(screen.getByRole('button', { name: /^Tu primer cambio comprobable/ }));
    await user.click(screen.getByRole('button', { name: 'Volver a practicar' }));

    expect(storage.writes).toEqual([KEY]);
    expect(notify).toHaveBeenCalledWith('Paso disponible para volver a practicar.');
    expect(
      screen.getByRole('checkbox', {
        name: 'Marcar como completado: Tu primer cambio comprobable',
      }),
    ).not.toBeChecked();
  });

  it('recreates the feedback region on every opening', async () => {
    const user = userEvent.setup();
    renderPage(
      openStore(recordingStorage(savedRoute({ quizAnswers: { 'rust-first-session': 0 } }))),
    );

    await user.click(screen.getByRole('button', { name: 'Empezar esta sesión' }));
    const first = document.getElementById('quiz-feedback');
    expect(first).toHaveTextContent('Revisemos la idea.');
    await user.click(screen.getByRole('button', { name: 'Seguir después' }));
    await user.click(screen.getByRole('button', { name: 'Empezar esta sesión' }));
    const second = document.getElementById('quiz-feedback');

    expect(second).not.toBe(first);
    expect(second).toHaveTextContent('Revisemos la idea.');
  });
});

describe('the focus timer', () => {
  it('starts, counts down and a duration stops it with one write', async () => {
    useFocusClock();
    const user = userEvent.setup();
    const storage = recordingStorage();
    renderPage(openStore(storage));
    const digits = screen.getByRole('timer', { name: 'Tiempo restante' });
    expect(digits).toHaveTextContent('25:00');

    await user.click(screen.getByRole('button', { name: 'Iniciar foco' }));
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(digits).toHaveTextContent('24:00');
    expect(screen.getByRole('button', { name: 'Pausar' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '45 min' }));
    expect(digits).toHaveTextContent('45:00');
    expect(screen.getByRole('button', { name: '45 min' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Iniciar foco' })).toBeInTheDocument();
    expect(storage.writes).toEqual([KEY]);
  });

  it('the reset button stops it without writing', async () => {
    useFocusClock();
    const user = userEvent.setup();
    const storage = recordingStorage();
    renderPage(openStore(storage));

    await user.click(screen.getByRole('button', { name: 'Iniciar foco' }));
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    await user.click(screen.getByRole('button', { name: 'Reiniciar temporizador' }));

    expect(screen.getByRole('timer', { name: 'Tiempo restante' })).toHaveTextContent('25:00');
    expect(screen.getByRole('button', { name: 'Iniciar foco' })).toBeInTheDocument();
    expect(storage.writes).toEqual([]);
  });

  it('keeps running after the page unmounts, which leaves no listener on the timer', async () => {
    useFocusClock();
    const user = userEvent.setup();
    const subscribe = focusTimer.state.subscribe;
    let listening = 0;
    vi.spyOn(focusTimer.state, 'subscribe').mockImplementation((listener) => {
      const unsubscribe = subscribe(listener);
      listening += 1;
      return () => {
        listening -= 1;
        unsubscribe();
      };
    });
    const { unmount } = renderPage(openStore(recordingStorage()));

    await user.click(screen.getByRole('button', { name: 'Iniciar foco' }));
    expect(listening).toBeGreaterThan(0);
    unmount();
    vi.advanceTimersByTime(60_000);

    expect(listening).toBe(0);
    expect(focusTimer.state.getState()).toMatchObject({ phase: 'running', remaining: 1440 });
  });
});
