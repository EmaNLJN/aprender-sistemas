import { LAMP, PAINT, type Scene } from '../../../../../shared/ui/miniature';
import { YELLOW } from '../looks';

export const LEAVING_VIEW = { origin: [250, 200], unit: 44, viewBox: '-9 62 610 480' } as const;

const WHITE = 'var(--color-white)';
const PAINTS = [PAINT.sky, PAINT.rose, PAINT.mint, PAINT.lilac, PAINT.sun] as const;

// Three drawers, and the page that waits at the door when there is no room for it.
export function whoLeaves(frames: readonly (number | null)[], waiting: number | null): Scene {
  return (stage) => {
    stage.island([-0.7, -0.7], [9, 6.6], PAINT.rose, 2.4);
    stage.box([0, 0, 0], [6.9, 1.8, 2.6], PAINT.cream);
    stage.box([-0.15, -0.15, 2.6], [7.2, 2.1, 0.2], PAINT.brick);
    frames.forEach((page, place) => {
      const x = 0.25 + place * 2.2;
      stage.box([x, 1.8, 0.3], [1.95, 0.05, 1.9], PAINT.night);
      stage.sign('left', [x + 0.97, 1.85, 1.82], String(place), 0.4, WHITE);
      if (page === null) return;
      stage.box([x + 0.15, 1.8, 0.45], [1.65, 1.1, 1.25], PAINTS[page % PAINTS.length]);
      stage.box([x + 0.4, 2.9, 0.65], [1.15, 0.05, 0.85], PAINT.paper);
      stage.sign('left', [x + 0.97, 2.95, 0.78], String(page), 0.76);
    });
    if (waiting !== null) {
      stage.box([2.4, 4.1, 0], [1.6, 1, 1.2], { ...PAINTS[waiting % PAINTS.length], top: LAMP });
      stage.box([2.62, 5.1, 0.18], [1.15, 0.05, 0.85], PAINT.paper);
      stage.sign('left', [3.2, 5.15, 0.32], String(waiting), 0.76);
    }
    stage.person(waiting === null ? [7.6, 3, 0] : [5.2, 4.6, 0], 1, YELLOW);
  };
}
