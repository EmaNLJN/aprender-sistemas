import { PAINT, type Scene } from '../../../shared/ui/miniature';

const ROOM_PAINTS = [
  [PAINT.sky, PAINT.sun, PAINT.mint],
  [PAINT.rose, PAINT.lilac, PAINT.brick],
];

// A floor plan seen from above: rooms without a roof.
export const roomsScene: Scene = (stage) => {
  stage.island([-0.6, -0.6], [7.4, 6.2], PAINT.cream, 1.8);

  ROOM_PAINTS.forEach((paints, row) =>
    paints.forEach((paint, column) => {
      const x = column * 2.1;
      const y = row * 2.6;
      stage.box([x, y, 0], [1.95, 2.4, 0.12], paint);
      stage.box([x, y, 0.12], [1.95, 0.16, 1.35], paint);
      stage.box([x, y + 0.16, 0.12], [0.16, 2.24, 1.35], paint);
      if ((column + row) % 2) stage.box([x + 0.7, y + 0.8, 0.12], [0.7, 0.7, 0.6], PAINT.cream);
      else stage.dome([x + 1.1, y + 1.2, 0.3], 0.36, row === 0 ? PAINT.brick : PAINT.sun);
    }),
  );
  stage.person([3.2, 4.4, 0.12], 0.8, { coat: PAINT.brick });
};
