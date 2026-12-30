export type Side = 'izquierda' | 'derecha';

export interface Walk {
  // Which one of the two is noted before the other.
  readonly notedFirst: Side;
  readonly stack: readonly number[];
  readonly opened: readonly number[];
  readonly story: string;
}

// The tree of the exercise: inside the folder i are 2i+1, on the left, and 2i+2, on the right.
export const FOLDERS = ['viaje', 'hotel', 'fotos', 'mapa', 'llaves', '', 'playa'] as const;

export const startWalk = (notedFirst: Side): Walk => ({
  notedFirst,
  stack: [0],
  opened: [],
  story: `En la pila está ${FOLDERS[0]}, sin abrir.`,
});

export const isOver = ({ stack }: Walk) => stack.length === 0;

export function openTop(walk: Walk): Walk {
  const { notedFirst, stack, opened } = walk;
  const folder = stack[stack.length - 1];
  const [left, right] = [2 * folder + 1, 2 * folder + 2];
  const inside = (notedFirst === 'izquierda' ? [left, right] : [right, left]).filter(
    (place) => (FOLDERS[place] ?? '') !== '',
  );
  const [first, second] = inside.map((place) => FOLDERS[place]);
  const noted =
    inside.length === 0
      ? 'Adentro no hay ninguna.'
      : inside.length === 1
        ? `Adentro hay una: anotaste ${first}.`
        : `Adentro hay dos: anotaste ${first}, y después ${second}.`;
  const next = [...stack.slice(0, -1), ...inside];
  const end = next.length === 0 ? ' La pila quedó vacía: ya se abrieron todas.' : '';
  return {
    notedFirst,
    stack: next,
    opened: [...opened, folder],
    story: `Abriste ${FOLDERS[folder]}. ${noted}${end}`,
  };
}
