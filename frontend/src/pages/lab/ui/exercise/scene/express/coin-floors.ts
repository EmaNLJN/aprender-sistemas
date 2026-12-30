import { counted } from '../../../../../../shared/lib/counted';

export interface Tossing {
  readonly floors: readonly number[];
  // The ways that get to the floor that is not finished yet.
  readonly ways: number;
  readonly story: string;
}

export const FLOORS = 6;

export const FIRST_TOSS: Tossing = {
  floors: [],
  ways: 1,
  story: 'Al piso 1 llega la escalera. Se tira la moneda.',
};

export function toss({ floors, ways }: Tossing, heads: boolean): Tossing {
  const floor = floors.length + 1;
  if (floor > FLOORS)
    return { floors, ways, story: 'Ya están los seis pisos: no hace falta tirar más.' };
  if (heads)
    return {
      floors,
      ways: ways + 1,
      story: `Cara: en el piso ${floor} también se detiene el ascensor ${ways + 1}. Se vuelve a tirar.`,
    };
  const next = floor === FLOORS ? 'Ya están los seis pisos.' : `Ahora, el piso ${floor + 1}.`;
  const arrive = ways === 1 ? 'llega' : 'llegan';
  return {
    floors: [...floors, ways],
    ways: 1,
    story: `Ceca: al piso ${floor} ${arrive} ${counted(ways, 'camino', 'caminos')}. ${next}`,
  };
}
