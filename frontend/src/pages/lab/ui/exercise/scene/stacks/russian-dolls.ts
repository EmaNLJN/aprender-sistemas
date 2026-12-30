export interface Dolls {
  // From the first one that was opened to the last one.
  readonly open: readonly number[];
  readonly right: boolean;
  readonly story: string;
}

export const SIZES = [4, 3, 2, 1] as const;
const WRONG = 'el orden está mal.';

export const ALL_CLOSED: Dolls = {
  open: [],
  right: true,
  story: 'Están todas cerradas, una adentro de la otra. La de afuera es la 4.',
};

export function openNext(dolls: Dolls): Dolls {
  const { open } = dolls;
  const last = open.length === 0 ? SIZES[0] + 1 : open[open.length - 1];
  if (last === 1) return { ...dolls, story: 'Adentro de la 1 no hay otra.' };
  return {
    ...dolls,
    open: [...open, last - 1],
    story: `Abriste la ${last - 1}. Es la última: está arriba de la pila.`,
  };
}

export function close(dolls: Dolls, size: number): Dolls {
  const { open, right } = dolls;
  if (open.length === 0)
    return { ...dolls, right: false, story: `No hay ninguna abierta: ${WRONG}` };
  const top = open[open.length - 1];
  if (top !== size)
    return {
      ...dolls,
      right: false,
      story: `Arriba de la pila está la ${top}, y no la ${size}: ${WRONG}`,
    };
  const left = open.slice(0, -1);
  const ending = right
    ? 'No queda ninguna abierta: están bien guardadas.'
    : 'No queda ninguna abierta, pero hubo un error: no están bien guardadas.';
  const now = left.length === 0 ? ending : `Ahora arriba está la ${left[left.length - 1]}.`;
  return { open: left, right, story: `Cerraste la ${size}. ${now}` };
}
