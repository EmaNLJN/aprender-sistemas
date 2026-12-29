import type { Scene } from '../../../../../../shared/ui/miniature';
import { bookShelf, keyHooks } from '../../../scenes/play/memories';

export interface MemoryState {
  // Rust: one page per hook, or none. Go: from the oldest to the newest.
  readonly pages: readonly (number | null)[];
  readonly asked: number;
  readonly misses: number;
  readonly story: string;
}

export interface MemoryRule {
  readonly empty: readonly (number | null)[];
  readonly places: readonly string[];
  readonly ask: (pages: MemoryState['pages'], page: number) => Answer;
  readonly picture: string;
  readonly draw: (pages: MemoryState['pages']) => Scene;
  readonly question: string;
}

interface Answer {
  readonly pages: MemoryState['pages'];
  readonly hit: boolean;
  readonly story: string;
}

export const PAGES = [0, 1, 2, 3, 4, 5, 6, 7] as const;
const HOOKS = 4;
const ROW = 3;

function askHook(pages: MemoryState['pages'], page: number): Answer {
  const hook = page % HOOKS;
  const there = pages[hook];
  if (there === page)
    return {
      pages,
      hit: true,
      story: `La página ${page} está en el gancho ${hook}: es un acierto.`,
    };
  const found =
    there === null
      ? 'que estaba vacío: es un fallo.'
      : `y ahí estaba la ${there}: es un fallo, y la borra.`;
  return {
    pages: pages.map((current, place) => (place === hook ? page : current)),
    hit: false,
    story: `La página ${page} va en el gancho ${hook}, ${found}`,
  };
}

export const RUST_HOOKS: MemoryRule = {
  empty: [null, null, null, null],
  places: ['gancho 0', 'gancho 1', 'gancho 2', 'gancho 3'],
  ask: askHook,
  picture: 'Una portería con cuatro ganchos para colgar llaves',
  draw: keyHooks,
  question: '¿Cuáles se borran entre sí, aunque sobren ganchos?',
};

function askRow(pages: MemoryState['pages'], page: number): Answer {
  if (pages.includes(page))
    return {
      pages,
      hit: true,
      story: `La página ${page} estaba anotada: es un acierto, y la fila no cambia.`,
    };
  const noted = [...pages.filter((current) => current !== null), page];
  const oldest = noted.length > ROW ? noted[0] : null;
  const kept = oldest === null ? noted : noted.slice(1);
  const empty = Array.from({ length: ROW - kept.length }, () => null);
  const leaving = oldest === null ? '' : `, y se va la ${oldest}`;
  return {
    pages: [...kept, ...empty],
    hit: false,
    story: `La página ${page} no estaba: es un fallo. Se anota al final${leaving}.`,
  };
}

export const GO_ROW: MemoryRule = {
  empty: [null, null, null],
  places: ['primera', 'segunda', 'tercera'],
  ask: askRow,
  picture: 'Un estante donde entran tres libros',
  draw: bookShelf,
  question: 'La fila va de la más vieja a la más nueva. ¿Se salva la que más se usa?',
};

export function forgetful(rule: MemoryRule): MemoryState {
  return { pages: rule.empty, asked: 0, misses: 0, story: 'Todavía no hay nada anotado.' };
}

export function askFor(rule: MemoryRule, state: MemoryState, page: number): MemoryState {
  const { pages, hit, story } = rule.ask(state.pages, page);
  return { pages, asked: state.asked + 1, misses: state.misses + (hit ? 0 : 1), story };
}
