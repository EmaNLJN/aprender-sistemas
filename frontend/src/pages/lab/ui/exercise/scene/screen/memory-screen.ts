export interface Ink {
  readonly number: number;
  readonly name: string;
  readonly spoken: string;
}

export interface ScreenWords {
  readonly inks: readonly Ink[];
  readonly cell: string;
}

export interface ScreenState {
  readonly memory: readonly number[];
  readonly place: number;
  readonly story: string;
}

export const LETTERS = ['H', 'O', 'L', 'A'] as const;
export const PLACES = [0, 1, 2, 3, 4] as const;
const LAST_PLACE = PLACES.length - 1;

export const RUST_SCREEN: ScreenWords = {
  cell: 'casas',
  inks: [
    { number: 15, name: 'blanco', spoken: 'el blanco' },
    { number: 4, name: 'rojo', spoken: 'el rojo' },
    { number: 2, name: 'verde', spoken: 'el verde' },
  ],
};

export const GO_SCREEN: ScreenWords = {
  cell: 'casilleros',
  inks: [
    { number: 31, name: 'blanco sobre azul', spoken: 'blanco sobre azul' },
    { number: 4, name: 'rojo sobre negro', spoken: 'rojo sobre negro' },
    { number: 2, name: 'verde sobre negro', spoken: 'verde sobre negro' },
  ],
};

export function blankScreen({ cell }: ScreenWords): ScreenState {
  return {
    memory: PLACES.flatMap(() => [0, 0]),
    place: 0,
    story: `Elegí un lugar y tocá una letra. ¿En qué ${cell} cae?`,
  };
}

export function writeLetter({ memory, place }: ScreenState, letter: string, ink: Ink): ScreenState {
  const number = letter.charCodeAt(0);
  const first = place * 2;
  const next = place < LAST_PLACE ? ` Sigue el lugar ${place + 1}.` : '';
  return {
    memory: memory.map((value, cell) => {
      if (cell === first) return number;
      return cell === first + 1 ? ink.number : value;
    }),
    place: Math.min(place + 1, LAST_PLACE),
    story: `En el lugar ${place} quedó la ${letter}: es el ${number}, y ${ink.spoken}, el ${ink.number}.${next}`,
  };
}
