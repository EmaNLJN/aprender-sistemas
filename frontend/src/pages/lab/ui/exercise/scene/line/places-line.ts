import type { Scene } from '../../../../../../shared/ui/miniature';
import { clothesLine, rowOfSeats } from '../../../scenes/play/line';

export interface Line {
  // One letter per place, and nothing where it is free.
  readonly places: readonly (string | null)[];
  readonly story: string;
}

export interface LineWords {
  readonly place: string;
  readonly picture: string;
  readonly draw: (places: Line['places']) => Scene;
  readonly refusal: (free: number, longest: number, wanted: number) => string;
  readonly question: string;
}

export const LENGTHS = [1, 2, 3, 4] as const;
export const REMOVABLE = ['A', 'B', 'C', 'D'] as const;
const FIRST_NEW_LETTER = 'E'.charCodeAt(0);

const FULL_LINE = ['A', 'A', null, 'B', null, null, 'C', 'C', 'C', null, 'D', null] as const;

const freeOf = (places: Line['places']) => places.filter((place) => place === null).length;

function howManyFree(free: number, verb: 'hay' | 'queda'): string {
  if (free === 0) return `no ${verb} ninguno libre`;
  if (free === 1) return `${verb} 1 libre`;
  return `${verb === 'queda' ? 'quedan' : verb} ${free} libres`;
}

export const RUST_LINE: LineWords = {
  place: 'broche',
  picture: 'Una soga con doce broches y ropa colgada',
  draw: clothesLine,
  refusal: (free, longest) =>
    `No entra: ${howManyFree(free, 'hay')}${free === 0 ? '' : `, y el hueco más largo es de ${longest}`}.`,
  question: '¿Qué hay que sacar para que entren cuatro seguidos?',
};

export const GO_LINE: LineWords = {
  place: 'asiento',
  picture: 'Una fila de doce asientos, con algunos ocupados',
  draw: rowOfSeats,
  refusal: (free, longest, wanted) =>
    free < wanted
      ? `No hay: ${howManyFree(free, 'queda')}.`
      : `Está repartido: ${howManyFree(free, 'hay')}, y el hueco más grande es de ${longest}.`,
  question: '¿Cuándo alcanza con reacomodar?',
};

export function firstLine({ place }: LineWords): Line {
  return {
    places: FULL_LINE,
    story: `Hay ${freeOf(FULL_LINE)} ${place}s libres.`,
  };
}

export function longestGap(places: Line['places']): number {
  let longest = 0;
  let inARow = 0;
  for (const place of places) {
    inARow = place === null ? inARow + 1 : 0;
    longest = Math.max(longest, inARow);
  }
  return longest;
}

export function putIn(words: LineWords, { places }: Line, wanted: number): Line {
  const start = places.findIndex(
    (_, first) =>
      first + wanted <= places.length &&
      places.slice(first, first + wanted).every((place) => place === null),
  );
  if (start === -1)
    return { places, story: words.refusal(freeOf(places), longestGap(places), wanted) };
  const letter = String.fromCharCode(FIRST_NEW_LETTER + new Set(places.filter(isNew)).size);
  return {
    places: places.map((place, index) =>
      index >= start && index < start + wanted ? letter : place,
    ),
    story: `Entra, desde el ${words.place} ${start}.`,
  };
}

const isNew = (place: string | null) => place !== null && !REMOVABLE.some((old) => old === place);

export function takeOut({ places }: Line, letter: string): Line {
  if (!places.includes(letter)) return { places, story: `${letter} ya no está.` };
  const left = places.map((place) => (place === letter ? null : place));
  return { places: left, story: `Salió ${letter}. Ahora hay ${freeOf(left)} libres.` };
}
