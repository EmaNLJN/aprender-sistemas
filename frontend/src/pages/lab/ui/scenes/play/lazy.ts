import { LAMP, PAINT, type Scene } from '../../../../../shared/ui/miniature';
import { BLUE, GREEN, RED } from '../looks';

export const SEATS_VIEW = { origin: [250, 200], unit: 44, viewBox: '-25 82 611 460' } as const;
export const BASEMENT_VIEW = { origin: [250, 200], unit: 44, viewBox: '-25 77 626 473' } as const;

// Six numbered places. All of them were promised, and only the ones that somebody used are there.
export function bookedSeats(taken: readonly boolean[]): Scene {
  return (stage) => {
    stage.island([-0.7, -0.7], [8.6, 7], PAINT.leaf, 2.4);
    taken.forEach((used, page) => {
      const row = Math.floor(page / 3);
      const x = 0.2 + (page % 3) * 2.2;
      const y = row * 2;
      const height = 1.7 - row * 1.1;
      if (page % 3 === 0) stage.box([0, y, 0], [6.8, 2, height], PAINT.cream);
      stage.box(
        [x, y + 0.35, height],
        [1.9, 1.25, used ? 0.5 : 0.1],
        used ? PAINT.sun : PAINT.mist,
      );
      if (used) stage.person([x + 0.95, y + 0.95, height + 0.5], 0.75, page % 2 ? RED : BLUE);
      stage.sign('left', [x + 0.95, y + 2, height - 0.5], String(page), 0.46);
    });
    stage.box([0, 4.4, 0], [6.8, 1.4, 0.08], PAINT.mint);
  };
}

const PAGE = 0.72;

// The reading room is above, and the basement below: a page is always in one of the two.
export function readAhead(brought: readonly boolean[]): Scene {
  const length = brought.length * PAGE;
  return (stage) => {
    stage.island([-0.7, -0.7], [9, 5.8], PAINT.lilac, 2.4);
    stage.box([0, 0, 0], [length, 1.7, 2.1], PAINT.mist);
    stage.box([-0.15, -0.15, 2.1], [length + 0.3, 2, 0.16], PAINT.cream);
    stage.box([length / 2 - 0.5, 1.7, 0.6], [1, 0.05, 0.9], { ...PAINT.sun, left: LAMP });
    stage.box([0, 2.5, 0], [length, 1.9, 0.12], PAINT.night);
    brought.forEach((there, page) => {
      const x = page * PAGE + 0.05;
      const [y, z] = there ? [0.55, 2.26] : [2.95, 0.12];
      stage.box([x, y, z], [PAGE - 0.1, 0.9, 0.85], there ? PAINT.sun : PAINT.sky);
      stage.sign('left', [x + PAGE / 2 - 0.05, y + 0.9, z + 0.26], String(page), 0.5);
    });
    stage.person([7.7, 2.7, 0], 0.95, GREEN);
  };
}
