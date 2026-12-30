export interface Moving {
  readonly table: readonly number[];
  // How many of the old drawers were already looked at.
  readonly looked: number;
  readonly story: string;
}

// As in the exercise, a 0 is an empty drawer.
export const OLD_TABLE = [15, 21, 0, 8, 18] as const;
const DRAWERS = OLD_TABLE.length * 2;

export const FIRST_MOVE: Moving = {
  table: Array.from({ length: DRAWERS }, () => 0),
  looked: 0,
  story: `La tabla nueva tiene ${DRAWERS} cajones, todos vacíos.`,
};

export const isMoved = ({ looked }: Moving) => looked === OLD_TABLE.length;

function freeFrom(table: readonly number[], drawer: number): number {
  return table[drawer] === 0 ? drawer : freeFrom(table, (drawer + 1) % DRAWERS);
}

export function moveNext({ table, looked }: Moving): Moving {
  const key = OLD_TABLE[looked];
  const end = looked === OLD_TABLE.length - 1 ? ' Ya se mudaron todas.' : '';
  if (key === 0)
    return {
      table,
      looked: looked + 1,
      story: `El cajón ${looked} está vacío: no hay nada que mudar.${end}`,
    };
  const wanted = key % DRAWERS;
  const drawer = freeFrom(table, wanted);
  const taken = drawer === wanted ? '' : ', y está ocupado';
  const trip =
    drawer === looked ? `sigue en el cajón ${drawer}` : `pasa del cajón ${looked} al ${drawer}`;
  return {
    table: table.map((old, index) => (index === drawer ? key : old)),
    looked: looked + 1,
    story: `Al ${key} le toca ${key} % ${DRAWERS}, que vale ${wanted}${taken}: ${trip}.${end}`,
  };
}
