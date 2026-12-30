export interface Chains {
  readonly origin: readonly number[];
  readonly target: readonly number[];
  readonly story: string;
}

export const FIRST_CHAINS: Chains = {
  origin: [7, 2, 9, 4],
  target: [],
  story: 'Todos los eslabones están en origen, y destino está vacía.',
};

export const isDone = ({ origin }: Chains) => origin.length === 0;

export function passFirst({ origin, target }: Chains): Chains {
  const [first, ...rest] = origin;
  const moved = `El ${first} se desenganchó de origen, y quedó adelante en destino.`;
  const done = 'Ahora origen quedó vacía: la cadena ya está dada vuelta.';
  return {
    origin: rest,
    target: [first, ...target],
    story: rest.length === 0 ? `${moved} ${done}` : moved,
  };
}

export function startFrom({ target }: Chains): Chains {
  return {
    origin: target,
    target: [],
    story: `La cadena dada vuelta es ahora origen, y el primero es el ${target[0]}.`,
  };
}

export const chainText = (chain: readonly number[]) =>
  chain.length === 0 ? 'vacía' : chain.join(' → ');
