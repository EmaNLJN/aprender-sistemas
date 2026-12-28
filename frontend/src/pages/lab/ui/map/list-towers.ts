import { DARKNESS, LAMP, PAINT, type Scene } from '../../../../shared/ui/miniature';

const TOWERS = [
  { paint: PAINT.rose, height: 2.6, ticket: 31 },
  { paint: PAINT.lilac, height: 3.3, ticket: 8 },
  { paint: PAINT.mint, height: 4.1, ticket: 45 },
  { paint: PAINT.sun, height: 2.9, ticket: 12 },
] as const;
const BATTLEMENTS = [
  [0, 0],
  [1.45, 0],
  [0, 1.2],
  [1.45, 1.2],
] as const;

// The building of Lists: four doors in a row, the one with the ticket 45 open and lit.
export const listTowers: Scene = (stage) => {
  stage.island([-1.1, -0.6], [10.2, 4], PAINT.cream, 3.2);
  TOWERS.forEach(({ paint, height, ticket }, index) => {
    const x = 0.1 + index * 2.05;
    stage.box([x, 0, 0], [1.85, 1.6, height], paint);
    stage.box([x - 0.08, -0.08, height], [2.01, 1.76, 0.16], paint);
    stage.door('left', [x + 0.5, 1.6, 0], [0.85, 1.45], paint.top, ticket === 45 ? LAMP : DARKNESS);
    stage.sign('left', [x + 0.925, 1.6, 1.85], String(ticket), 0.52);
    const roof = height + 0.16;
    if (index === 0) stage.dome([x + 0.92, 0.8, roof], 0.62, PAINT.brick);
    if (index === 1) {
      for (const [a, b] of BATTLEMENTS) stage.box([x + a, b, roof], [0.4, 0.4, 0.35], paint);
    }
    if (index === 2) {
      stage.box([x + 0.42, 0.3, roof], [1, 1, 0.8], paint);
      stage.door('left', [x + 0.72, 1.3, roof], [0.4, 0.6], paint.top);
      stage.flag([x + 0.92, 0.8, height + 0.96], 1.5, PAINT.brick.left);
    }
    if (index === 3) stage.dome([x + 0.92, 0.8, roof], 0.62, PAINT.sky);
  });
  stage.person([2.1, 2.7, 0], 0.9, { coat: PAINT.brick });
};
