export interface Desk {
  // From the first one to the last one.
  readonly order: readonly number[];
  readonly story: string;
}

export const WINDOWS = [1, 2, 3, 4, 5] as const;

// The four of the window and its neighbours, and the two of the front of the desk.
const CHANGED = 6;

export const FIRST_DESK: Desk = {
  order: [2, 5, 1, 4, 3],
  story: 'La 2 es la primera, y la 3, la última.',
};

export function bringForward({ order }: Desk, used: number): Desk {
  if (order[0] === used)
    return { order, story: `La ${used} ya era la primera: no hay nada que cambiar.` };
  const next = [used, ...order.filter((other) => other !== used)];
  const last = next[next.length - 1];
  const end = order[order.length - 1] === used ? ` Ahora la última es la ${last}.` : '';
  return {
    order: next,
    story: `La ${used} pasó adelante de todo.${end} Se cambiaron ${CHANGED} direcciones, y no se copió ninguna ventana.`,
  };
}
