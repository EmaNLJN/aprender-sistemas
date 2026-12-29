export interface LogState {
  readonly doing: number;
  readonly rings: number;
  readonly log: readonly string[];
  readonly story: string;
}

export const ORDERS = ['traer', 'sumar', 'guardar'] as const;

export const WORKING: LogState = {
  doing: 0,
  rings: 0,
  log: [],
  story: `El procesador está haciendo «${ORDERS[0]}».`,
};

export function isOver({ doing }: LogState): boolean {
  return doing === ORDERS.length;
}

const times = (count: number) => (count === 1 ? 'una vez' : `${count} veces`);

export function ring(state: LogState): LogState {
  if (isOver(state)) return { ...state, story: 'El programa ya terminó.' };
  const rings = state.rings + 1;
  return {
    ...state,
    rings,
    story: `Sonó ${times(rings)} mientras hacía «${ORDERS[state.doing]}».`,
  };
}

export function finishOrder({ doing, rings, log }: LogState): LogState {
  const finished = ORDERS[doing];
  const next = doing + 1;
  const done = `Terminó «${finished}»${rings > 0 ? `, atendió ${times(rings)}` : ''}`;
  const after = next < ORDERS.length ? `ahora hace «${ORDERS[next]}».` : 'no queda nada por hacer.';
  return {
    doing: next,
    rings: 0,
    log: [...log, finished, ...Array.from({ length: rings }, () => 'atender')],
    story: `${done}, y ${after}`,
  };
}
