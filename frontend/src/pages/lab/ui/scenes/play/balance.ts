import { PAINT, type Scene } from '../../../../../shared/ui/miniature';
import { LEFT, RIGHT, SIGNS } from '../../exercise/scene/balance/red-black';
import { COLUMN, DROP, stand, type Place } from './tree';

export const MOBILE_VIEW = { origin: [250, 200], unit: 44, viewBox: '52 -123 564 647' } as const;
export const PAINTED_VIEW = { origin: [250, 200], unit: 44, viewBox: '52 58 519 440' } as const;

const WHITE = 'var(--color-white)';

interface Spot {
  readonly name: number;
  readonly depth: number;
  readonly below: readonly number[];
}

// From left to right. The place of each rod does not change when others are hung.
const RODS: readonly Spot[] = [
  { name: 6, depth: 3, below: [] },
  { name: 4, depth: 2, below: [6] },
  { name: 2, depth: 1, below: [4, 5] },
  { name: 5, depth: 2, below: [] },
  { name: 1, depth: 0, below: [2, 3] },
  { name: 3, depth: 1, below: [7] },
  { name: 7, depth: 2, below: [] },
];
const TOP = 3 * DROP + 0.4;
const FIRST_ROD = RODS.findIndex(({ name }) => name === 1);

export function hangingMobile(hung: readonly number[]): Scene {
  const present = RODS.filter(({ name }) => hung.includes(name));
  const places = present.map(({ name, depth, below }): Place => ({
    text: String(name),
    column: RODS.findIndex((rod) => rod.name === name),
    depth,
    paint: name === 1 ? PAINT.sun : PAINT.sky,
    children: below.flatMap((lower) => {
      const index = present.findIndex((rod) => rod.name === lower);
      return index === -1 ? [] : [index];
    }),
  }));
  return (stage) => {
    stage.box([-0.8, 1.3, 0], [0.3, 0.3, TOP + 2], PAINT.cream);
    stage.box([RODS.length * COLUMN + 0.4, 1.3, 0], [0.3, 0.3, TOP + 2], PAINT.cream);
    stand(stage, places, { columns: RODS.length, top: TOP, posts: false });
    stage.box([FIRST_ROD * COLUMN + 0.46, 1.45, TOP + 1.05], [0.12, 0.12, 0.8], PAINT.night);
    stage.box([-0.8, 1.2, TOP + 1.8], [RODS.length * COLUMN + 1.5, 0.5, 0.35], PAINT.brick);
  };
}

// The signs from left to right, and how far each one is from the first.
const ORDER = [6, 4, 2, 5, 1, 3] as const;
const DEPTHS: Readonly<Record<number, number>> = { 1: 0, 2: 1, 3: 1, 4: 2, 5: 2, 6: 3 };

export function paintedSigns(red: readonly number[]): Scene {
  const places = ORDER.map((sign, column): Place => ({
    text: String(sign),
    column,
    depth: DEPTHS[sign],
    paint: red.includes(sign) ? PAINT.brick : PAINT.night,
    ink: WHITE,
    children: SIGNS.flatMap((next) =>
      LEFT[sign] === next || RIGHT[sign] === next ? [ORDER.indexOf(next)] : [],
    ),
  }));
  return (stage) => stand(stage, places);
}
