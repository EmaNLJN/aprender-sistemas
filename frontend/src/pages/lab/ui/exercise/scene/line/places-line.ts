import { counted } from '../../../../../../shared/lib/counted';

export interface Line {
  // One letter per place, and nothing where it is free.
  readonly places: readonly (string | null)[];
  readonly story: string;
}

export interface LineWords {
  readonly place: string;
  readonly picture: string;
  readonly furniture: 'rope' | 'seats';
  readonly refusal: (free: number, longest: number, wanted: number) => string;
  readonly question: string;
}

export const LENGTHS = [1, 2, 3, 4] as const;
export const REMOVABLE = ['A', 'B', 'C', 'D'] as const;
const FIRST_NEW_LETTER = 'E'.charCodeAt(0);

const FULL_LINE = ['A', 'A', null, 'B', null, null, 'C', 'C', 'C', null, 'D', null] as const;

const freeOf = (places: Line['places']) => places.filter((place) => place === null).length;

const freePlaces = (free: number) => counted(free, 'libre', 'libres');

export const RUST_LINE: LineWords = {
  place: 'broche',
  picture: 'Una soga con doce broches y ropa colgada',
  furniture: 'rope',
  refusal: (free, longest) =>
    free === 0
      ? 'No entra: no hay ninguno libre.'
      : `No entra: hay ${freePlaces(free)}, y el hueco más largo es de ${longest}.`,
  question: '¿Qué hay que sacar para que entren cuatro seguidos?',
};

export const GO_LINE: LineWords = {
  place: 'asiento',
  picture: 'Una fila de doce asientos, con algunos ocupados',
  furniture: 'seats',
  refusal: (free, longest, wanted) => {
    if (free === 0) return 'No hay: no queda ninguno libre.';
    if (free < wanted) return `No hay: ${free === 1 ? 'queda' : 'quedan'} ${freePlaces(free)}.`;
    return `Está repartido: hay ${freePlaces(free)}, y el hueco más grande es de ${longest}.`;
  },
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
  return { places: left, story: `Salió ${letter}. Ahora hay ${freePlaces(freeOf(left))}.` };
}
