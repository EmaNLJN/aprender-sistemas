import { PAINT, type Scene } from '../../../shared/ui/miniature';

const UPRIGHT_BOOKS = [
  { paint: PAINT.brick, width: 0.55, height: 3.3 },
  { paint: PAINT.sky, width: 0.75, height: 2.8 },
  { paint: PAINT.mint, width: 0.5, height: 3.6 },
  { paint: PAINT.lilac, width: 0.9, height: 3.1 },
  { paint: PAINT.rose, width: 0.6, height: 2.6 },
  { paint: PAINT.night, width: 0.7, height: 3.4 },
  { paint: PAINT.sky, width: 0.5, height: 2.9 },
];

const PILED_BOOKS = [
  { paint: PAINT.rose, width: 1.7 },
  { paint: PAINT.mint, width: 1.5 },
  { paint: PAINT.sun, width: 1.6 },
];

export const shelfScene: Scene = (stage) => {
  stage.island([-0.6, -0.6], [7.4, 3.6], PAINT.sun, 1.8);
  let x = 0;
  for (const { paint, width, height } of UPRIGHT_BOOKS) {
    stage.box([x, 0, 0], [width, 1.7, height], paint);
    stage.box([x + 0.1, 1.7, height - 0.8], [width - 0.2, 0.01, 0.28], {
      top: PAINT.cream.top,
      left: PAINT.cream.top,
      right: PAINT.cream.top,
    });
    x += width + 0.03;
  }
  PILED_BOOKS.forEach(({ paint, width }, level) => {
    stage.box([4.9 + (1.7 - width) / 2, 0.3, level * 0.42], [width, 1.5, 0.4], paint);
  });
  stage.person([5.75, 1, 1.26], 0.75, { coat: PAINT.leaf });
};
