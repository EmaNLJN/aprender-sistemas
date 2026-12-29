import { PAINT, type Scene } from '../../../../../shared/ui/miniature';
import { BLUE, GREEN } from '../looks';

export const MEMORIES_VIEW = { origin: [250, 200], unit: 44, viewBox: '6 11 595 522' } as const;

type Pages = readonly (number | null)[];

const PAINTS = [PAINT.sun, PAINT.sky, PAINT.rose, PAINT.mint, PAINT.lilac, PAINT.brick] as const;
const paintOf = (page: number) => PAINTS[page % PAINTS.length];

// The board of the porter: each hook has its number, and room for a single key.
export function keyHooks(pages: Pages): Scene {
  return (stage) => {
    stage.island([-0.7, -0.7], [9, 6.2], PAINT.rose, 2.4);
    stage.box([0, 0, 0], [7.4, 0.8, 3.7], PAINT.cream);
    stage.box([-0.2, -0.2, 3.7], [7.8, 1.2, 0.22], PAINT.brick);
    pages.forEach((page, hook) => {
      const x = 0.3 + hook * 1.75;
      stage.box([x, 0.8, 1], [1.55, 0.08, 2.4], PAINT.paper);
      stage.sign('left', [x + 0.77, 0.88, 2.85], String(hook), 0.42);
      stage.box([x + 0.68, 0.88, 2.55], [0.18, 0.2, 0.14], PAINT.night);
      if (page === null) return;
      stage.box([x + 0.28, 0.9, 1.35], [1, 0.12, 1.15], paintOf(page));
      stage.sign('left', [x + 0.78, 1.02, 1.6], String(page), 0.8);
    });
    stage.box([0.6, 2.4, 0], [4.6, 1.1, 1.05], PAINT.sky);
    stage.box([0.45, 2.3, 1.05], [4.9, 1.35, 0.14], PAINT.brick);
    stage.person([6.6, 3, 0], 1, BLUE);
  };
}

// A shelf with room for three books. The oldest one is on the left.
export function bookShelf(pages: Pages): Scene {
  return (stage) => {
    stage.island([-0.7, -0.7], [9, 6.2], PAINT.sky, 2.4);
    stage.box([0, 0, 0], [6.6, 0.3, 3.9], PAINT.cream);
    stage.box([0, 0.3, 0], [6.6, 1.5, 1], PAINT.brick);
    stage.box([-0.15, 0.2, 1], [6.9, 1.75, 0.16], PAINT.cream);
    pages.forEach((page, place) => {
      if (page === null) return;
      const x = 0.4 + place * 2.05;
      stage.box([x, 0.6, 1.16], [1.5, 0.9, 2.1], paintOf(page));
      stage.box([x + 0.25, 1.5, 1.6], [1, 0.04, 1.05], PAINT.paper);
      stage.sign('left', [x + 0.75, 1.54, 1.8], String(page), 0.85);
    });
    stage.person([6.3, 3.1, 0], 1, GREEN);
  };
}
