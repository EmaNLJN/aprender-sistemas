import { PAINT, type Point, type Scene, type Spot } from '../../../shared/ui/miniature';

const WIDTH = 5.4;
const DEPTH = 4;
const STOREY = 2.25;
const SLAB = 0.16;
const BLOCK_HEIGHTS = [0.35, 0.9, 0.5, 1.2, 0.7, 0.4, 1, 0.55, 0.35, 0.8, 0.4, 0.6];
const BLOCK_PAINTS = [PAINT.sun, PAINT.lilac, PAINT.brick, PAINT.cream];
const DISK_PAINTS = [PAINT.lilac, PAINT.sky, PAINT.sun];

// An open building with one floor for each family of workshops: memory, disks and a board.
export const boxScene: Scene = (stage) => {
  stage.island([-0.7, -0.7], [7, 5.6], PAINT.cream, 2.2);

  [PAINT.sky, PAINT.mint, PAINT.rose].forEach((paint, floor) => {
    const base = floor * STOREY;
    const ground = base + SLAB;
    const ceiling = base + STOREY;
    const wall = (end: Point): Spot[] => [
      [0, 0, ground],
      [...end, ground],
      [...end, ceiling],
      [0, 0, ceiling],
    ];
    stage.box([0, 0, base], [WIDTH, DEPTH, SLAB], paint);
    stage.face(wall([WIDTH, 0]), paint.left);
    stage.face(wall([0, DEPTH]), paint.right);

    if (floor === 0)
      BLOCK_HEIGHTS.forEach((height, index) => {
        const column = Math.floor(index / 3);
        const row = index % 3;
        stage.box(
          [0.5 + column * 1.15, 0.4 + row * 1.05, ground],
          [0.85, 0.75, height],
          BLOCK_PAINTS[(column + row) % BLOCK_PAINTS.length],
        );
      });

    if (floor === 1) {
      DISK_PAINTS.forEach((disk, stack) => {
        for (let plate = 0; plate < 3; plate += 1)
          stage.box([0.6 + stack * 1.6, 0.6, ground + plate * 0.42], [1.1, 1.1, 0.34], disk);
      });
      stage.box([0.6, 2.4, ground], [1.4, 0.8, 0.5], PAINT.brick);
      stage.person([3.4, 2.8, ground], 0.75, { coat: PAINT.sun });
    }

    if (floor === 2) {
      for (let column = 0; column < 4; column += 1)
        for (let row = 0; row < 3; row += 1)
          stage.box(
            [0.5 + column * 0.8, 0.6 + row * 0.8, ground],
            [0.8, 0.8, 0.12],
            (column + row) % 2 ? PAINT.night : PAINT.cream,
          );
      stage.dome([4.4, 1.4, ground + 0.35], 0.5, PAINT.sun);
      stage.person([4.4, 2.9, ground], 0.75, { coat: PAINT.sky });
    }
  });

  for (const [x, y] of [
    [WIDTH - 0.14, 0],
    [0, DEPTH - 0.14],
    [WIDTH - 0.14, DEPTH - 0.14],
  ])
    stage.box([x, y, SLAB], [0.14, 0.14, 3 * STOREY - SLAB], PAINT.cream);
};
