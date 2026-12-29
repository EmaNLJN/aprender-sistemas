import { LAMP, PAINT, type Scene } from '../../../../../shared/ui/miniature';
import { RED } from '../looks';

export const TRAIL_VIEW = { origin: [250, 200], unit: 44, viewBox: '-48 65 657 503' } as const;

interface House {
  readonly door: number;
  readonly inside: number;
}

const COLUMNS = 4;
const WALLS = [PAINT.rose, PAINT.sky, PAINT.lilac, PAINT.mint] as const;

// Two rows of houses: the number of the door on the wall, and the paper on the door.
export function paperTrail(houses: readonly House[], at: number): Scene {
  return (stage) => {
    stage.island([-0.7, -0.7], [9.2, 7.6], PAINT.leaf, 2.4);
    houses.forEach(({ door, inside }, index) => {
      const x = (index % COLUMNS) * 2.05;
      const y = Math.floor(index / COLUMNS) * 3.3;
      const here = door === at;
      stage.box([x, y, 0], [1.7, 1.5, 1.8], WALLS[index % WALLS.length]);
      stage.box([x - 0.1, y - 0.1, 1.8], [1.9, 1.7, 0.2], here ? PAINT.sun : PAINT.cream);
      stage.sign('left', [x + 0.42, y + 1.5, 1.2], String(door), 0.46);
      const paper = here ? { ...PAINT.sun, left: LAMP } : PAINT.paper;
      stage.box([x + 0.7, y + 1.5, 0.35], [0.85, 0.06, 0.95], paper);
      stage.sign('left', [x + 1.12, y + 1.56, 0.55], String(inside), 0.7);
      if (here) stage.person([x + 0.85, y + 0.8, 2], 0.95, RED);
    });
  };
}
