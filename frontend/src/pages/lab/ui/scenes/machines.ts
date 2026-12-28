import { DARKNESS, LAMP, PAINT, type Scene } from '../../../../shared/ui/miniature';
import { BLUE, FLAG_RED, GREEN, PURPLE, RED, YELLOW, ground } from './looks';

export const abacus: Scene = (stage) => {
  ground(stage, PAINT.sun);
  stage.box([0.1, 0.6, 0], [4.8, 0.7, 0.35], PAINT.brick);
  stage.box([0.1, 0.8, 0.35], [0.3, 0.3, 3.4], PAINT.brick);
  const beads = [
    { count: 4, paint: PAINT.sky },
    { count: 2, paint: PAINT.mint },
    { count: 5, paint: PAINT.lilac },
  ];
  beads.forEach(({ count, paint }, row) => {
    const z = 0.8 + row * 1.05;
    stage.box([0.4, 0.9, z + 0.25], [4.2, 0.1, 0.1], PAINT.night);
    for (let bead = 0; bead < count; bead += 1)
      stage.box([0.55 + bead * 0.62, 0.68, z], [0.5, 0.55, 0.6], paint);
  });
  stage.box([4.6, 0.8, 0.35], [0.3, 0.3, 3.4], PAINT.brick);
  stage.box([0.1, 0.8, 3.75], [4.8, 0.3, 0.25], PAINT.brick);
  stage.person([3, 3.2, 0], 0.95, BLUE);
};

export const growingColumns: Scene = (stage) => {
  stage.island([-0.6, -0.4], [7.4, 3.4], PAINT.lilac, 2);
  [PAINT.sky, PAINT.mint, PAINT.sun, PAINT.rose, PAINT.brick].forEach((paint, place) => {
    const height = 0.8 + place * 0.75;
    stage.box([place * 1.25, 0.2, 0], [1.1, 1.3, height], paint);
  });
  stage.person([5.5, 0.85, 3.8], 0.8, RED);
  stage.person([1.8, 2.3, 0], 0.9, GREEN);
};

export const sortingGate: Scene = (stage) => {
  stage.island([-0.7, -0.5], [7.8, 5], PAINT.cream, 2);
  stage.box([0, 1.4, 0], [2.6, 1, 0.55], PAINT.night);
  stage.box([0.3, 1.6, 0.55], [0.6, 0.6, 0.6], PAINT.rose);
  stage.box([1.4, 1.6, 0.55], [0.6, 0.6, 0.6], PAINT.sky);
  stage.box([4, 0.2, 0], [2.6, 0.9, 0.55], PAINT.night);
  stage.box([2.6, 0.2, 0], [1.4, 3.5, 2.5], PAINT.mint);
  stage.box([2.5, 0.1, 2.5], [1.6, 3.7, 0.16], PAINT.mint);
  stage.arch('right', [4, 1.05, 0.2], 0.8, 1.2, DARKNESS);
  stage.arch('right', [4, 3.35, 0.2], 0.8, 1.2, LAMP);
  stage.box([5.2, 0.35, 0.55], [0.6, 0.6, 0.6], PAINT.sky);
  stage.box([4, 2.6, 0], [2.6, 0.9, 0.55], PAINT.night);
  stage.box([5, 2.75, 0.55], [0.6, 0.6, 0.6], PAINT.rose);
  stage.person([1.3, 3.5, 0], 0.95, YELLOW);
};

export const ledger: Scene = (stage) => {
  ground(stage, PAINT.mint);
  for (let disk = 0; disk < 5; disk += 1)
    stage.box([0.2, 0.2, disk * 0.62], [2.2, 2.2, 0.46], disk % 2 === 0 ? PAINT.lilac : PAINT.sky);
  stage.box([3, 0.6, 0], [2.2, 2.7, 0.28], PAINT.brick);
  stage.box([3.08, 0.68, 0.28], [2.04, 2.54, 0.16], PAINT.paper);
  for (let line = 0; line < 4; line += 1) {
    const y = 1.05 + line * 0.5;
    const end = line === 3 ? 4.1 : 4.8;
    stage.face(
      [
        [3.4, y, 0.45],
        [end, y, 0.45],
        [end, y + 0.12, 0.45],
        [3.4, y + 0.12, 0.45],
      ],
      PAINT.lilac.left,
    );
  }
  stage.person([1.9, 3.6, 0], 0.95, RED);
};

export const antenna: Scene = (stage) => {
  stage.island([-0.9, -0.9], [5.6, 4.8], PAINT.sky, 2.2);
  stage.box([0.2, 0.2, 0], [2.6, 2, 1.7], PAINT.rose);
  stage.box([0.1, 0.1, 1.7], [2.8, 2.2, 0.16], PAINT.rose);
  stage.door('left', [0.6, 2.2, 0], [0.75, 1.15], PAINT.rose.top, LAMP);
  stage.arch('right', [2.8, 1.7, 0.5], 0.8, 0.8, DARKNESS);
  stage.box([1.3, 1, 1.86], [0.3, 0.3, 3], PAINT.night);
  for (const [width, z] of [
    [2, 3],
    [1.4, 3.8],
    [0.8, 4.5],
  ])
    stage.box([1.45 - width / 2, 1.05, z], [width, 0.2, 0.14], PAINT.brick);
  stage.dome([1.45, 1.15, 4.9], 0.22, PAINT.sun);
  stage.person([3.6, 2.9, 0], 0.95, PURPLE);
};

export const archipelago: Scene = (stage) => {
  const islet = (x: number, y: number, height: number, paint = PAINT.rose) => {
    stage.island([x, y], [1.9, 1.9], PAINT.mint, 1.1);
    stage.box([x + 0.4, y + 0.4, 0], [1.1, 1.1, height], paint);
    stage.box([x + 0.32, y + 0.32, height], [1.26, 1.26, 0.14], paint);
  };
  islet(0, 0, 1.6, PAINT.sky);
  stage.box([1.9, 0.75, -0.2], [1.6, 0.4, 0.14], PAINT.cream);
  stage.box([0.75, 1.9, -0.2], [0.4, 1.6, 0.14], PAINT.cream);
  islet(3.5, 0, 2.5, PAINT.lilac);
  stage.flag([4.45, 0.95, 2.64], 1.2, FLAG_RED);
  islet(0, 3.5, 1.1, PAINT.sun);
  stage.box([4.25, 1.9, -0.2], [0.4, 1.6, 0.14], PAINT.cream);
  stage.box([1.9, 4.25, -0.2], [1.6, 0.4, 0.14], PAINT.cream);
  islet(3.5, 3.5, 1.9, PAINT.brick);
  stage.person([2.7, 4.5, -0.06], 0.8, BLUE);
};

export const board: Scene = (stage) => {
  stage.island([-0.7, -0.7], [6, 6], PAINT.cream, 2);
  for (let row = 0; row < 5; row += 1)
    for (let column = 0; column < 5; column += 1)
      stage.box(
        [column * 0.92, row * 0.92, 0],
        [0.92, 0.92, 0.2],
        (row + column) % 2 === 0 ? PAINT.night : PAINT.mist,
      );
  stage.box([0.2, 1.1, 0.2], [0.55, 0.55, 1.1], PAINT.sky);
  stage.dome([3.2, 0.5, 0.25], 0.4, PAINT.brick);
  stage.box([2.05, 2.05, 0.2], [0.55, 0.55, 0.6], PAINT.sun);
  stage.dome([4.15, 2.3, 0.25], 0.4, PAINT.mint);
  stage.person([1.4, 3.25, 0.2], 0.85, RED);
  stage.person([3.25, 4.1, 0.2], 0.85, BLUE);
};

export const beacon: Scene = (stage) => {
  stage.island([-0.9, -0.9], [7, 4.6], PAINT.night, 2.2);
  stage.face(
    [
      [1.8, 1, 3.7],
      [1.8, 1.4, 3.3],
      [5.9, 3.2, 0.02],
      [5.9, 0, 0.02],
    ],
    LAMP,
    { opacity: 0.55 },
  );
  stage.box([0.2, 0.2, 0], [1.9, 1.9, 3.2], PAINT.lilac);
  stage.box([0.05, 0.05, 3.2], [2.2, 2.2, 0.16], PAINT.lilac);
  stage.box([0.55, 0.55, 3.36], [1.2, 1.2, 0.9], { top: LAMP, left: LAMP, right: PAINT.sun.left });
  stage.dome([1.15, 1.15, 4.26], 0.72, PAINT.brick);
  stage.door('left', [0.75, 2.1, 0], [0.75, 1.25], PAINT.lilac.top);
  stage.dome([4.6, 1.3, 0.35], 0.6, PAINT.sky);
  stage.dome([3.2, 2.6, 0.25], 0.38, PAINT.brick);
};

export const parkingLot: Scene = (stage) => {
  stage.island([-0.6, -0.6], [7.4, 5.4], PAINT.lilac, 2);
  const taken = [PAINT.brick, null, PAINT.sky, PAINT.sun, null, PAINT.mint, PAINT.rose, null];
  taken.forEach((paint, place) => {
    const x = 0.1 + (place % 4) * 1.55;
    const y = place < 4 ? 0 : 2.5;
    stage.box([x, y, 0], [1.35, 1.7, 0.1], PAINT.paper);
    if (paint !== null) stage.box([x + 0.2, y + 0.25, 0.1], [0.95, 1.2, 0.85], paint);
    stage.sign('left', [x + 0.68, y + 1.7, -0.02], String(place), 0.01);
  });
  stage.person([2.5, 3.4, 0.1], 0.9, GREEN);
};

export const computer: Scene = (stage) => {
  ground(stage, PAINT.sun);
  stage.box([0.1, 0.1, 0], [1.3, 2.4, 3.4], PAINT.lilac);
  for (const z of [2.7, 2.1]) stage.box([0.3, 2.5, z], [0.9, 0.05, 0.3], PAINT.night);
  stage.box([0.55, 2.5, 0.8], [0.35, 0.05, 0.35], { top: LAMP, left: LAMP, right: LAMP });
  stage.box([2.7, 0.7, 0], [1.6, 0.9, 0.2], PAINT.mist);
  stage.box([3.35, 0.95, 0.2], [0.3, 0.3, 0.6], PAINT.mist);
  stage.box([2, 0.8, 0.8], [3, 0.4, 2.1], PAINT.night);
  stage.box([2.2, 1.2, 1], [2.6, 0.03, 1.7], PAINT.sky);
  stage.box([2.3, 2.4, 0], [2.4, 0.9, 0.14], PAINT.paper);
  stage.person([4.9, 3.6, 0], 0.95, YELLOW);
};
