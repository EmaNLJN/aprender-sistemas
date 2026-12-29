// How the language of the exercise writes the piece and the two states of a wire.
export interface BenchWords {
  piece: string;
  on: string;
  off: string;
}

export type Wires = readonly [a: boolean, b: boolean];

export const RUST_GATE: BenchWords = { piece: 'nand', on: 'true', off: 'false' };
export const GO_GATE: BenchWords = { piece: 'Nand', on: '1', off: '0' };

export const EVERY_PAIR: readonly Wires[] = [
  [false, false],
  [false, true],
  [true, false],
  [true, true],
];

export function nand([a, b]: Wires): boolean {
  return !(a && b);
}

export function samePair([a, b]: Wires, other: Wires): boolean {
  return a === other[0] && b === other[1];
}
