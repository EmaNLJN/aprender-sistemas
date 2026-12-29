export type Ring = 0 | 3;

export interface GateOrder {
  readonly name: string;
  readonly spoken: string;
  readonly reserved: boolean;
}

export const RINGS: readonly Ring[] = [3, 0];
export const WHO: Readonly<Record<Ring, string>> = { 3: 'Un programa', 0: 'El kernel' };

export interface GateWords {
  readonly orders: readonly GateOrder[];
  readonly refusal: string;
  // In the exercise of Go, a program that gives a reserved order gives no more.
  readonly stops: boolean;
}

export const RUST_GATE_WORDS: GateWords = {
  orders: [
    { name: '80', spoken: '80', reserved: true },
    { name: '81', spoken: '81', reserved: true },
    { name: '35', spoken: '35', reserved: false },
  ],
  refusal: 'el procesador no la hace, y le avisa al kernel.',
  stops: false,
};

export const GO_GATE_WORDS: GateWords = {
  orders: [
    { name: 'parar', spoken: '«parar»', reserved: true },
    { name: 'cambiar los permisos', spoken: '«cambiar los permisos»', reserved: true },
    { name: 'sumar', spoken: '«sumar»', reserved: false },
  ],
  refusal: 'el procesador lo frena ahí mismo, y le avisa al kernel.',
  stops: true,
};

export function passes(ring: Ring, order: GateOrder): boolean {
  return ring === 0 || !order.reserved;
}

export function storyOf({ refusal }: GateWords, ring: Ring, order: GateOrder): string {
  const answer = passes(ring, order) ? 'el procesador la hace.' : refusal;
  return `${WHO[ring]} da la orden ${order.spoken}: ${answer}`;
}
