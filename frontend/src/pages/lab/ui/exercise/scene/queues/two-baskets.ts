import { counted } from '../../../../../../shared/lib/counted';

export interface Laundry {
  // Both baskets go from the bottom to the top.
  readonly arrivals: readonly string[];
  readonly departures: readonly string[];
  readonly washed: readonly string[];
  readonly moves: number;
  readonly story: string;
}

const CLOTHES = ['campera', 'bufanda', 'falda', 'chaleco', 'poncho'] as const;

export const FIRST_LAUNDRY: Laundry = {
  arrivals: [],
  departures: [],
  washed: [],
  moves: 0,
  story: 'Los dos canastos están vacíos: el de entrada y el de salida.',
};

export function arrive(laundry: Laundry): Laundry {
  const { arrivals, departures, washed } = laundry;
  const next = CLOTHES[arrivals.length + departures.length + washed.length];
  if (next === undefined) return { ...laundry, story: 'Ya llegó toda la ropa.' };
  return {
    ...laundry,
    arrivals: [...arrivals, next],
    story: `Llegó ${next}: queda arriba de entrada.`,
  };
}

function takeTop(laundry: Laundry, before: string, after: string): Laundry {
  const { departures, washed } = laundry;
  const top = departures[departures.length - 1];
  return {
    ...laundry,
    departures: departures.slice(0, -1),
    washed: [...washed, top],
    story: `${before}Se lavó ${top}${after}.`,
  };
}

export function wash(laundry: Laundry): Laundry {
  const { arrivals, departures, moves } = laundry;
  if (departures.length > 0) return takeTop(laundry, '', ', que estaba arriba de salida');
  const count = arrivals.length;
  if (count === 0) return { ...laundry, story: 'No hay ropa esperando.' };
  const moved = `${count === 1 ? 'se mudó' : 'se mudaron'} ${counted(count, 'prenda', 'prendas')}`;
  const turned = count === 1 ? '' : ', y se dieron vuelta';
  return takeTop(
    { ...laundry, arrivals: [], departures: [...arrivals].reverse(), moves: moves + count },
    `salida estaba vacío: ${moved}${turned}. `,
    '',
  );
}
