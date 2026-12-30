import {
  PAINT,
  type Paint,
  type Scene,
  type Spot,
  type Stage,
} from '../../../../../shared/ui/miniature';
import { BLUE } from '../looks';

export const STACKS_VIEW = { origin: [250, 200], unit: 44, viewBox: '29 78 557 433' } as const;

const DOLLS = [PAINT.mint, PAINT.sun, PAINT.sky, PAINT.rose] as const;
const PAGES = [PAINT.paper, PAINT.sky, PAINT.sun, PAINT.mint] as const;
const SHOWN = 6;

function doll(stage: Stage, [x, y, z]: Spot, size: number): void {
  const wide = 0.7 + size * 0.24;
  const paint = DOLLS[size - 1];
  stage.box([x - wide / 2, y - wide / 2, z], [wide, wide, wide * 1.15], paint);
  stage.dome([x, y, z + wide * 1.3], wide * 0.44, paint);
  stage.sign('left', [x, y + wide / 2, z + wide * 0.35], String(size), wide * 0.55);
}

function plate(stage: Stage, [x, y, z]: Spot, wide: number, text: string, paint: Paint): void {
  stage.box([x - wide / 2, y - 0.8, z], [wide, 1.6, 0.62], paint);
  stage.sign('left', [x, y + 0.8, z + 0.16], text, Math.min(0.46, (wide * 1.7) / text.length));
}

// The dolls that are still closed are one inside the other: only the biggest one is seen.
export function russianDolls(open: readonly number[]): Scene {
  const closed = open.length === 0 ? DOLLS.length : open[open.length - 1] - 1;
  return (stage) => {
    stage.island([-0.7, -0.7], [8.6, 5.6], PAINT.rose, 2.4);
    if (closed > 0) doll(stage, [1.6, 1.8, 0], closed);
    stage.box([3.7, 0.3, 0], [3.4, 2.6, 0.2], PAINT.cream);
    open.forEach((size, index) => {
      const spot: Spot = [5.4, 1.6, 0.2 + index * 0.62];
      plate(stage, spot, 1.3 + size * 0.36, String(size), DOLLS[size - 1]);
    });
    stage.person([0.5, 4, 0], 0.95, BLUE);
  };
}

// The page that is open is the one on top of the pile. A long pile only shows its last ones.
export function browserHistory(pages: readonly string[]): Scene {
  const shown = pages.slice(-SHOWN);
  const current = pages[pages.length - 1];
  return (stage) => {
    stage.island([-0.7, -0.7], [8.6, 5.6], PAINT.sky, 2.4);
    stage.box([0.9, 0.6, 0], [1.3, 0.7, 0.4], PAINT.mist);
    stage.box([-0.1, 0.7, 0.4], [3.4, 0.4, 2.5], PAINT.night);
    stage.box([0.1, 1.1, 0.65], [3, 0.05, 2], PAINT.paper);
    stage.sign('left', [1.6, 1.15, 1.45], current, 0.58);
    stage.box([4, 0.3, 0], [3.2, 2.6, 0.2], PAINT.cream);
    shown.forEach((page, index) => {
      const top = index === shown.length - 1;
      const paint = top ? PAINT.sun : PAGES[index % 2];
      plate(stage, [5.6, 1.6, 0.2 + index * 0.62], 2.6, page, paint);
    });
    stage.person([2.6, 3.8, 0], 0.95, BLUE);
  };
}
