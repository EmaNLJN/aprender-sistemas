import { PAINT, type Scene } from '../../../../../shared/ui/miniature';
import { LEFT, RIGHT, SIGNS } from '../../exercise/scene/balance/red-black';
import { RODS } from '../../exercise/scene/balance/mobile';
import { COLUMN, DROP, stand, type Place } from './tree';

export const MOBILE_VIEW = { origin: [250, 200], unit: 44, viewBox: '52 -123 564 647' } as const;
export const PAINTED_VIEW = { origin: [250, 200], unit: 44, viewBox: '52 58 519 440' } as const;

const WHITE = 'var(--color-white)';

// From left to right. The place of each rod does not change when others are hung.
const PLACES = [6, 4, 2, 5, 1, 3, 7] as const;
const TOP = 3 * DROP + 0.4;

function depthOf(rod: number): number {
  const hanging = RODS.find((one) => one.rod === rod);
  return hanging === undefined ? 0 : depthOf(hanging.holder) + 1;
}

export function hangingMobile(hung: readonly number[]): Scene {
  const present = PLACES.filter((rod) => hung.includes(rod));
  const places = present.map((rod): Place => ({
    text: String(rod),
    column: PLACES.indexOf(rod),
    depth: depthOf(rod),
    paint: rod === 1 ? PAINT.sun : PAINT.sky,
    children: present.flatMap((lower, index) =>
      RODS.some((one) => one.rod === lower && one.holder === rod) ? [index] : [],
    ),
  }));
  return (stage) => {
    stage.box([-0.8, 1.3, 0], [0.3, 0.3, TOP + 2], PAINT.cream);
    stage.box([PLACES.length * COLUMN + 0.4, 1.3, 0], [0.3, 0.3, TOP + 2], PAINT.cream);
    stand(stage, places, { columns: PLACES.length, top: TOP, posts: false });
    stage.box(
      [PLACES.indexOf(1) * COLUMN + 0.46, 1.45, TOP + 1.05],
      [0.12, 0.12, 0.8],
      PAINT.night,
    );
    stage.box([-0.8, 1.2, TOP + 1.8], [PLACES.length * COLUMN + 1.5, 0.5, 0.35], PAINT.brick);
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
  return (stage) => stand(stage, places, { branches: PAINT.cream.left });
}
