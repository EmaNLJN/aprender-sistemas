import { DARKNESS, LAMP, PAINT, type Scene } from '../../../../shared/ui/miniature';
import { BLUE, FLAG_GOLD, GREEN, RED, YELLOW, ground } from './looks';

export const openBook: Scene = (stage) => {
  ground(stage, PAINT.sky);
  stage.box([0.2, 0.2, 0], [4.6, 3, 0.3], PAINT.brick);
  stage.box([0.3, 0.3, 0.3], [2.1, 2.8, 0.22], PAINT.paper);
  stage.box([2.6, 0.3, 0.3], [2.1, 2.8, 0.22], PAINT.paper);
  for (const x of [0.6, 2.9])
    for (let line = 0; line < 4; line += 1) {
      const y = 0.75 + line * 0.55;
      const end = x + (line === 3 ? 0.9 : 1.5);
      stage.face(
        [
          [x, y, 0.53],
          [end, y, 0.53],
          [end, y + 0.12, 0.53],
          [x, y + 0.12, 0.53],
        ],
        PAINT.lilac.left,
      );
    }
  stage.person([4.9, 3.7, 0], 0.95, RED);
};

export const pedestals: Scene = (stage) => {
  ground(stage);
  const row = [
    { x: 0, height: 1.5, paint: PAINT.sky, text: '7' },
    { x: 1.9, height: 2.2, paint: PAINT.mint, text: '3.5' },
    { x: 3.8, height: 1.2, paint: PAINT.rose, text: 'sí' },
  ];
  for (const { x, height, paint, text } of row) {
    stage.box([x, 0.4, 0], [1.5, 1.5, height], paint);
    stage.box([x - 0.08, 0.32, height], [1.66, 1.66, 0.14], paint);
    stage.sign('left', [x + 0.75, 1.9, height / 2 - 0.2], text, 0.62);
  }
  stage.box([0.45, 0.85, 1.64], [0.6, 0.6, 0.6], PAINT.sun);
  stage.dome([2.65, 1.15, 2.4], 0.45, PAINT.brick);
  stage.flag([4.55, 1.15, 1.34], 1.1, FLAG_GOLD);
  stage.person([2.9, 3.3, 0], 0.95, GREEN);
};

export const twoDoors: Scene = (stage) => {
  ground(stage, PAINT.mint);
  stage.box([0, 0, 0], [5, 1.1, 2.9], PAINT.lilac);
  stage.box([-0.1, -0.1, 2.9], [5.2, 1.3, 0.16], PAINT.lilac);
  stage.door('left', [0.7, 1.1, 0], [1.1, 1.9], PAINT.rose.top, LAMP);
  stage.door('left', [3.1, 1.1, 0], [1.1, 1.9], PAINT.sky.top, DARKNESS);
  stage.face(
    [
      [0.8, 1.2, 0.01],
      [1.7, 1.2, 0.01],
      [3, 3.6, 0.01],
      [2.3, 3.6, 0.01],
    ],
    PAINT.cream.left,
  );
  stage.face(
    [
      [3.2, 1.2, 0.01],
      [4.1, 1.2, 0.01],
      [3, 3.6, 0.01],
      [2.3, 3.6, 0.01],
    ],
    PAINT.cream.left,
  );
  stage.person([2.65, 3.7, 0], 0.95, YELLOW);
};

export const carousel: Scene = (stage) => {
  ground(stage, PAINT.sun);
  const seats = [
    [1.9, 0, PAINT.rose],
    [0, 1.3, PAINT.sky],
    [3.8, 0.9, PAINT.mint],
    [0.7, 3.1, PAINT.lilac],
    [3.3, 2.9, PAINT.brick],
  ] as const;
  for (const [x, y, paint] of seats.slice(0, 3)) stage.box([x, y, 0], [0.9, 0.9, 0.7], paint);
  stage.box([1.75, 1.4, 0], [1.4, 1.4, 3.4], PAINT.cream);
  stage.box([1.1, 0.8, 3.4], [2.7, 2.7, 0.25], PAINT.brick);
  stage.dome([2.45, 2.15, 3.65], 1.1, PAINT.sun);
  stage.flag([2.45, 2.15, 4.75], 1, FLAG_GOLD);
  for (const [x, y, paint] of seats.slice(3)) stage.box([x, y, 0], [0.9, 0.9, 0.7], paint);
  stage.person([1.15, 3.55, 0.7], 0.8, BLUE);
};

export const chests: Scene = (stage) => {
  ground(stage);
  stage.box([0.2, 0.5, 0], [2, 1.5, 1.2], PAINT.sky);
  stage.box([0.12, 0.42, 1.2], [2.16, 1.66, 0.5], PAINT.sky);
  stage.box([1.05, 2, 0.75], [0.35, 0.06, 0.45], PAINT.sun);
  stage.box([2.9, 0.5, 0], [2, 1.5, 1.2], PAINT.brick);
  stage.face(
    [
      [3.05, 0.65, 1.21],
      [4.75, 0.65, 1.21],
      [4.75, 1.85, 1.21],
      [3.05, 1.85, 1.21],
    ],
    DARKNESS,
  );
  stage.box([3.4, 0.9, 1.21], [0.7, 0.7, 0.7], PAINT.sun);
  stage.box([2.9, 0.3, 1.2], [2, 0.2, 1.3], PAINT.brick);
  stage.person([2.6, 3.4, 0], 0.95, GREEN);
};

export const factory: Scene = (stage) => {
  ground(stage, PAINT.sky);
  stage.box([0.4, 0.2, 0], [0.7, 0.7, 4], PAINT.rose);
  stage.box([0.3, 0.1, 4], [0.9, 0.9, 0.3], PAINT.brick);
  stage.box([0, 0.9, 0], [3.4, 2, 2.1], PAINT.lilac);
  stage.box([-0.1, 0.8, 2.1], [3.6, 2.2, 0.16], PAINT.lilac);
  for (const x of [0.4, 1.4]) stage.arch('left', [x, 2.9, 0.6], 0.7, 1, LAMP);
  stage.arch('right', [3.4, 2.4, 0], 1, 1.2, DARKNESS);
  stage.box([3.4, 1.4, 0], [1.9, 1, 0.45], PAINT.night);
  stage.box([4.3, 1.55, 0.45], [0.65, 0.65, 0.65], PAINT.sun);
  stage.person([2.4, 3.8, 0], 0.95, RED);
};

export const letterBlocks: Scene = (stage) => {
  ground(stage, PAINT.lilac);
  const block = (x: number, y: number, z: number, text: string, paint = PAINT.rose) => {
    stage.box([x, y, z], [1.4, 1.4, 1.4], paint);
    stage.sign('left', [x + 0.7, y + 1.4, z + 0.36], text, 1);
  };
  block(0, 0.4, 0, 'A', PAINT.brick);
  block(1.6, 0.4, 0, 'ñ', PAINT.sun);
  block(3.2, 0.4, 0, 'é', PAINT.mint);
  block(0.8, 0.4, 1.4, 'ü', PAINT.sky);
  block(2.4, 0.4, 1.4, '日', PAINT.rose);
  stage.person([2.3, 3.1, 0], 0.95, BLUE);
};
