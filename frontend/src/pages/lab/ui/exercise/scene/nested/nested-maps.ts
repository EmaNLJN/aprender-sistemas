export interface TwoLevelMap {
  readonly guest: readonly (number | null)[];
  readonly host: readonly (number | null)[];
  readonly question: string;
}

export interface Trip {
  readonly page: number;
  readonly looked: 0 | 1 | 2;
  // What is known of each page: its real frame, nothing if it is missing, or not known yet.
  readonly found: Readonly<Record<number, number | null>>;
  readonly story: string;
}

export const RUST_NESTED: TwoLevelMap = {
  guest: [1, 2, 0],
  host: [4, 2, 5],
  question: '¿En qué marco creía la invitada que estaba cada página?',
};

export const GO_NESTED: TwoLevelMap = {
  guest: [1, 0, null],
  host: [4, null],
  question: '¿Qué páginas no llegan a ningún marco de verdad?',
};

const start = (page: number) => `La página ${page} va primero al mapa de la invitada.`;

export const FIRST_TRIP: Trip = { page: 0, looked: 0, found: {}, story: start(0) };

export function choosePage({ found }: Trip, page: number): Trip {
  return { page, looked: 0, found, story: start(page) };
}

export function lookNext({ guest, host }: TwoLevelMap, trip: Trip): Trip {
  const { page, looked, found } = trip;
  const frame = guest[page];
  if (looked === 2) return { ...trip, story: `La página ${page} ya pasó por los dos mapas.` };
  if (frame === null)
    return {
      ...trip,
      looked: 1,
      found: { ...found, [page]: null },
      story: `En el mapa de la invitada, la página ${page} no está. Ya no hay qué buscar en el otro.`,
    };
  if (looked === 0)
    return {
      ...trip,
      looked: 1,
      story: `El mapa de la invitada manda la página ${page} a su marco ${frame}.`,
    };
  const real = host[frame];
  return {
    ...trip,
    looked: 2,
    found: { ...found, [page]: real },
    story:
      real === null
        ? `En el de la anfitriona, ese marco ${frame} no está.`
        : `El de la anfitriona dice que ese marco ${frame} está, de verdad, en el ${real}.`,
  };
}
