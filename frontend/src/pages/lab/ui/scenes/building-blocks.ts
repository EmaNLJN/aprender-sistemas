import { DARKNESS, LAMP, PAINT, type Paint, type Scene } from '../../../../shared/ui/miniature';
import { BLUE, FLAG_GOLD, FLAG_RED, GREEN, PURPLE, RED, YELLOW, ground } from './looks';

// One house, one key: only one of the two people can carry it.
export const houseAndKey: Scene = (stage) => {
  ground(stage, PAINT.mint);
  stage.box([0.2, 0.2, 0], [2.8, 2.2, 2.4], PAINT.rose);
  stage.box([0.05, 0.05, 2.4], [3.1, 2.5, 0.2], PAINT.brick);
  stage.box([0.8, 0.7, 2.6], [1.6, 1.2, 0.7], PAINT.brick);
  stage.door('left', [1.2, 2.4, 0], [0.9, 1.5], PAINT.rose.top, LAMP);
  stage.person([3.5, 2.7, 0], 0.95, RED);
  stage.box([4.05, 2.95, 0.55], [0.3, 0.3, 0.3], PAINT.sun);
  stage.person([4.9, 3.3, 0], 0.95, BLUE);
};

export const dollHouse: Scene = (stage) => {
  ground(stage);
  const room = (x: number, z: number, paint: Paint) => {
    stage.box([x, 0, z], [2.2, 2.4, 0.14], paint);
    stage.box([x, 0, z + 0.14], [2.2, 0.14, 1.5], paint);
    stage.box([x, 0.14, z + 0.14], [0.14, 2.26, 1.5], paint);
  };
  room(0.2, 0, PAINT.sky);
  stage.box([0.9, 0.7, 0.14], [0.9, 0.8, 0.5], PAINT.sun);
  room(2.5, 0, PAINT.mint);
  stage.box([3.2, 0.6, 0.14], [0.6, 0.6, 1], PAINT.brick);
  room(0.2, 1.64, PAINT.rose);
  stage.dome([1.3, 1.2, 1.9], 0.4, PAINT.sky);
  room(2.5, 1.64, PAINT.lilac);
  stage.person([3.7, 1.4, 1.78], 0.8, YELLOW);
  stage.person([2.6, 3.6, 0], 0.95, GREEN);
};

export const brokenBridge: Scene = (stage) => {
  stage.island([-0.7, 0], [2.6, 3], PAINT.mint, 2.4);
  stage.box([-0.4, 0.4, 0], [1.2, 1.2, 2.6], PAINT.rose);
  stage.box([-0.5, 0.3, 2.6], [1.4, 1.4, 0.16], PAINT.rose);
  stage.box([1.9, 1, -0.3], [0.55, 1, 0.3], PAINT.brick);
  stage.box([2.5, 1, -0.3], [0.55, 1, 0.3], PAINT.brick);
  stage.island([4.7, 0], [2.6, 3], PAINT.sun, 2.4);
  stage.box([4.1, 1, -0.3], [0.55, 1, 0.3], PAINT.brick);
  stage.box([5.7, 0.4, 0], [1.2, 1.2, 1.8], PAINT.sky);
  stage.dome([6.3, 1, 1.8], 0.55, PAINT.brick);
  stage.person([1.1, 2.1, 0], 0.95, RED);
  stage.flag([5.1, 2.3, 0], 1.4, FLAG_RED);
};

export const warehouse: Scene = (stage) => {
  ground(stage, PAINT.lilac);
  const paints = [PAINT.brick, PAINT.sun, PAINT.mint, PAINT.sky, PAINT.rose];
  for (let level = 0; level < 3; level += 1) {
    const z = level * 1.35;
    stage.box([0, 0.3, z], [5, 1.4, 0.14], PAINT.night);
    for (let place = 0; place < 4; place += 1) {
      const side = 0.7 + ((place + level) % 3) * 0.12;
      stage.box(
        [0.25 + place * 1.2, 0.5, z + 0.14],
        [side, side, side],
        paints[(place * 2 + level) % paints.length],
      );
    }
    for (const x of [0, 4.86]) stage.box([x, 1.56, z + 0.14], [0.14, 0.14, 1.21], PAINT.night);
  }
  stage.box([0, 0.3, 4.05], [5, 1.4, 0.14], PAINT.night);
  stage.person([3.4, 3.2, 0], 0.95, YELLOW);
};

export const conveyor: Scene = (stage) => {
  stage.island([-0.9, -0.4], [8.6, 3.2], PAINT.sky, 1.8);
  stage.box([-0.4, 0.5, 0], [7.6, 1.1, 0.7], PAINT.night);
  const goods = [PAINT.sun, PAINT.rose, PAINT.mint, PAINT.brick];
  goods.slice(0, 2).forEach((paint, place) => {
    stage.box([place * 1.3 - 0.1, 0.7, 0.7], [0.7, 0.7, 0.7], paint);
  });
  stage.box([2.7, 0.1, 0], [1.6, 1.9, 2.6], PAINT.lilac);
  stage.box([2.6, 0, 2.6], [1.8, 2.1, 0.16], PAINT.lilac);
  stage.arch('left', [3.1, 2, 1.1], 0.8, 0.9, LAMP);
  stage.arch('right', [4.3, 1.55, 0.7], 1, 1.2, DARKNESS);
  goods.slice(2).forEach((paint, place) => {
    stage.dome([5.2 + place * 1.3, 1.05, 0.75], 0.4, paint);
  });
  stage.person([1.4, 2.4, 0], 0.9, GREEN);
};

export const sameMould: Scene = (stage) => {
  ground(stage);
  [PAINT.sky, PAINT.rose, PAINT.mint].forEach((paint, place) => {
    const x = place * 1.8;
    stage.box([x, 0.4, 0], [1.4, 1.4, 2.6], paint);
    stage.box([x - 0.08, 0.32, 2.6], [1.56, 1.56, 0.16], paint);
    stage.dome([x + 0.7, 1.1, 2.76], 0.52, paint);
    stage.door('left', [x + 0.35, 1.8, 0], [0.7, 1.2], paint.top);
  });
  stage.person([2.9, 3.3, 0], 0.95, PURPLE);
};

export const lanes: Scene = (stage) => {
  stage.island([-0.6, -0.6], [7.8, 4.8], PAINT.cream, 2);
  const runners = [
    { paint: PAINT.sky, look: BLUE, at: 3.9 },
    { paint: PAINT.mint, look: GREEN, at: 1.4 },
    { paint: PAINT.sun, look: YELLOW, at: 5 },
    { paint: PAINT.rose, look: RED, at: 2.6 },
  ];
  runners.forEach(({ paint }, lane) => {
    stage.box([-0.2, lane - 0.2, 0], [7, 0.86, 0.14], paint);
  });
  stage.box([6.3, -0.3, 0.14], [0.2, 0.2, 2.6], PAINT.night);
  runners.forEach(({ look, at }, lane) => stage.person([at, lane + 0.25, 0.14], 0.85, look));
  stage.box([6.3, 3.6, 0.14], [0.2, 0.2, 2.6], PAINT.night);
  stage.box([6.3, -0.3, 2.3], [0.2, 4.1, 0.7], PAINT.brick);
};

export const linkedTowers: Scene = (stage) => {
  stage.island([-0.7, -0.5], [2.8, 2.8], PAINT.lilac, 2.2);
  stage.box([0, 0.2, 0], [1.4, 1.4, 3], PAINT.sky);
  stage.box([-0.08, 0.12, 3], [1.56, 1.56, 0.16], PAINT.sky);
  stage.dome([0.7, 0.9, 3.16], 0.5, PAINT.brick);
  stage.box([1.4, 0.65, 1.7], [3, 0.5, 0.16], PAINT.cream);
  stage.person([2.7, 0.95, 1.86], 0.75, RED);
  stage.island([4, -0.5], [2.8, 2.8], PAINT.mint, 2.2);
  stage.box([4.4, 0.2, 0], [1.4, 1.4, 2.2], PAINT.sun);
  stage.box([4.32, 0.12, 2.2], [1.56, 1.56, 0.16], PAINT.sun);
  stage.flag([5.1, 0.9, 2.36], 1.3, FLAG_RED);
  stage.door('left', [0.35, 1.6, 0], [0.7, 1.2], PAINT.sky.top);
  stage.door('left', [4.75, 1.6, 0], [0.7, 1.2], PAINT.sun.top, LAMP);
};

export const village: Scene = (stage) => {
  stage.island([-0.7, -0.7], [6.6, 6], PAINT.mint, 2);
  const house = (x: number, y: number, paint: Paint, roof: Paint) => {
    stage.box([x, y, 0], [1.6, 1.5, 1.2], paint);
    stage.box([x - 0.1, y - 0.1, 1.2], [1.8, 1.7, 0.18], roof);
    stage.box([x + 0.35, y + 0.3, 1.38], [0.9, 0.9, 0.45], roof);
    stage.door('left', [x + 0.5, y + 1.5, 0], [0.55, 0.85], paint.top);
  };
  house(0, 0, PAINT.sky, PAINT.night);
  house(3.2, 0, PAINT.rose, PAINT.brick);
  house(0, 2.8, PAINT.cream, PAINT.lilac);
  stage.dome([2.5, 2.4, 0.1], 0.5, PAINT.leaf);
  house(3.2, 2.8, PAINT.sun, PAINT.brick);
  stage.person([2.4, 4.3, 0], 0.9, BLUE);
};

export const clockTower: Scene = (stage) => {
  stage.island([-0.9, -0.9], [4.6, 4.6], PAINT.cream, 2.4);
  stage.box([0.2, 0.2, 0], [2.4, 2.4, 3.6], PAINT.lilac);
  stage.box([0.05, 0.05, 3.6], [2.7, 2.7, 0.2], PAINT.lilac);
  stage.box([0.35, 0.35, 3.8], [2.1, 2.1, 1.9], PAINT.rose);
  stage.door('left', [0.95, 2.6, 0], [0.9, 1.5], PAINT.lilac.top, LAMP);
  stage.arch('left', [0.75, 2.45, 4.1], 1.3, 1.3, PAINT.paper.top);
  stage.face(
    [
      [1.36, 2.46, 4.7],
      [1.44, 2.46, 4.7],
      [1.44, 2.46, 5.25],
      [1.36, 2.46, 5.25],
    ],
    DARKNESS,
  );
  stage.face(
    [
      [1.36, 2.46, 4.7],
      [1.36, 2.46, 4.8],
      [1.8, 2.46, 4.95],
      [1.8, 2.46, 4.85],
    ],
    PAINT.brick.right,
  );
  stage.box([0.25, 0.25, 5.7], [2.3, 2.3, 0.18], PAINT.rose);
  stage.dome([1.4, 1.4, 5.88], 0.9, PAINT.brick);
  stage.person([2.9, 3.1, 0], 0.95, GREEN);
};

export const vault: Scene = (stage) => {
  ground(stage, PAINT.night);
  stage.box([0.6, 0.2, 0], [3.8, 2.6, 3.2], PAINT.sky);
  stage.box([0.45, 0.05, 3.2], [4.1, 2.9, 0.25], PAINT.sky);
  stage.box([1.5, 2.8, 0.4], [2, 0.22, 2.2], PAINT.mist);
  stage.box([2.2, 3.02, 1.2], [0.6, 0.12, 0.6], PAINT.sun);
  for (const [x, z] of [
    [1.6, 0.55],
    [3.15, 0.55],
    [1.6, 2.2],
    [3.15, 2.2],
  ])
    stage.box([x, 3.02, z], [0.2, 0.06, 0.2], PAINT.night);
  stage.flag([2.5, 1.5, 3.45], 1.1, FLAG_GOLD);
  stage.person([4.7, 3.5, 0], 0.95, RED);
};
