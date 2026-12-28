import type { Exercise } from '../../../../../entities/exercise';

export interface TicketWords {
  ask: string;
  counter: string;
  found: string;
  yes: string;
  picture: string;
}

export interface TicketPuzzle {
  numbers: readonly number[];
  foundAt: number;
  words: TicketWords;
}

const WORDS: Readonly<Record<string, TicketWords>> = {
  'rust-162': {
    ask: 'Preguntar',
    counter: 'cuenta',
    found: 'Lo encontraste',
    yes: '¡Yo!',
    picture: 'Una persona recorre las torres preguntando por el ticket',
  },
  'go-162': {
    ask: 'Abrir cajón',
    counter: 'abiertos',
    found: 'La encontraste',
    yes: '¡Acá!',
    picture: 'Una persona recorre las torres abriendo cajones en busca de la ficha',
  },
};

// The first test reads like `name(&[31, 8], 8)` in Rust and `Name([]int{31, 8}, 8)` in Go.
const LIST_AND_TARGET = /[[{]([\d,\s]+)[\]}]\s*,\s*(\d+)/;

export function ticketPuzzleOf(exercise: Exercise): TicketPuzzle | null {
  const words = WORDS[exercise.id];
  if (!words) return null;
  const match = LIST_AND_TARGET.exec(exercise.tests[0].expression);
  if (!match) return null;
  const numbers = match[1].split(',').map(Number);
  const foundAt = numbers.indexOf(Number(match[2]));
  return foundAt < 0 ? null : { numbers, foundAt, words };
}
