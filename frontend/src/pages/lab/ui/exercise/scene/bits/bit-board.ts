import { EVERY_CABLE, WEIGHTS, isLit } from '../cables';

export interface BoardState {
  readonly number: number;
  readonly story: string;
}

function worth(number: number): string {
  if (number === 0) return 'Están todos apagados: vale 0.';
  return `${WEIGHTS.filter((weight) => isLit(number, weight)).join(' + ')}: vale ${number}.`;
}

export const FIRST_BOARD: BoardState = { number: 12, story: worth(12) };

export function flip({ number }: BoardState, weight: number): BoardState {
  const next = number ^ weight;
  return { number: next, story: worth(next) };
}

export function shift({ number }: BoardState, side: 'left' | 'right'): BoardState {
  const next = side === 'right' ? number >> 1 : (number << 1) & EVERY_CABLE;
  const fallen = isLit(number, side === 'right' ? 1 : 128);
  const where = side === 'right' ? 'a la derecha' : 'a la izquierda';
  const what = fallen ? 'Se cayó un cable prendido' : `Se corrieron un lugar ${where}`;
  return { number: next, story: `${what}: ${number} pasó a ${next}.` };
}
