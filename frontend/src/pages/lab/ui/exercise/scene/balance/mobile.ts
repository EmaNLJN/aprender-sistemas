import { joinWithAnd } from '../../../../../../shared/lib/join-with-and';

interface Rod {
  readonly rod: number;
  readonly holder: number;
  readonly side: 'izquierda' | 'derecha';
}

export interface HangingMobile {
  readonly hung: readonly number[];
  readonly story: string;
}

// The place of each rod is greater than the one that holds it, as in the exercise.
export const RODS: readonly Rod[] = [
  { rod: 2, holder: 1, side: 'izquierda' },
  { rod: 3, holder: 1, side: 'derecha' },
  { rod: 4, holder: 2, side: 'izquierda' },
  { rod: 5, holder: 2, side: 'derecha' },
  { rod: 6, holder: 4, side: 'izquierda' },
  { rod: 7, holder: 3, side: 'derecha' },
];

export const FIRST_MOBILE: HangingMobile = {
  hung: [1],
  story: 'Del techo cuelga sólo la varilla 1: mide 1.',
};

const hangingFrom = (hung: readonly number[], holder: number) =>
  RODS.filter((rod) => rod.holder === holder && hung.includes(rod.rod)).map(({ rod }) => rod);

export function heightOf(hung: readonly number[], rod: number): number {
  return 1 + Math.max(0, ...hangingFrom(hung, rod).map((lower) => heightOf(hung, lower)));
}

const withAllBelow = (hung: readonly number[], rod: number): readonly number[] => [
  rod,
  ...hangingFrom(hung, rod).flatMap((lower) => withAllBelow(hung, lower)),
];

export function toggle(mobile: HangingMobile, rod: number): HangingMobile {
  const { hung } = mobile;
  const place = RODS.find((one) => one.rod === rod);
  if (place === undefined) return mobile;
  const { holder, side } = place;
  const now = (next: readonly number[]) => `Ahora la 1 mide ${heightOf(next, 1)}.`;
  if (hung.includes(rod)) {
    const [, ...others] = withAllBelow(hung, rod);
    const next = hung.filter((other) => other !== rod && !others.includes(other));
    const along =
      others.length === 0
        ? ''
        : `, y con ella ${joinWithAnd(others.map((other) => `la ${other}`))}`;
    return { hung: next, story: `Descolgaste la ${rod}${along}. ${now(next)}` };
  }
  if (!hung.includes(holder))
    return { hung, story: `La ${rod} cuelga de la ${holder}, y la ${holder} no está.` };
  const next = [...hung, rod];
  return {
    hung: next,
    story: `Colgaste la ${rod}, a la ${side} de la ${holder}. ${now(next)}`,
  };
}
