import { PAINT, type Scene } from '../../../../shared/ui/miniature';
import { BLUE, FLAG_GOLD, GREEN, PURPLE, RED, YELLOW } from './looks';

// A typewriter: a sheet with a few words on it, and one key lit for each letter.
export const typewriter: Scene = (stage) => {
  stage.island([-1, -0.8], [7.6, 6.2], PAINT.cream, 2.4);
  stage.box([0.9, 0.5, 1.3], [3.4, 0.12, 2.6], PAINT.paper);
  [
    { z: 3.4, width: 2.2 },
    { z: 3, width: 2.7 },
    { z: 2.6, width: 1.4 },
  ].forEach(({ z, width }) => {
    stage.box([1.2, 0.62, z], [width, 0.03, 0.12], PAINT.night);
  });
  stage.box([0.3, 0.3, 0], [4.6, 1.5, 1.3], PAINT.sky);
  stage.box([0, 0.75, 1.3], [5.2, 0.6, 0.5], PAINT.night);
  stage.box([0.3, 1.8, 0], [4.6, 1.9, 0.6], PAINT.sky);
  [0, 1, 2].forEach((row) => {
    [0, 1, 2, 3, 4, 5].forEach((key) => {
      const lit = (row === 0 && key === 4) || (row === 1 && key === 1) || (row === 2 && key === 3);
      const paint = lit ? PAINT.sun : PAINT.paper;
      stage.box([0.6 + key * 0.68, 1.95 + row * 0.56, 0.6], [0.46, 0.38, 0.24], paint);
    });
  });
  stage.person([5.4, 3.7, 0], 0.95, RED);
};

// A cash register: what was typed comes out as a long ticket, with its prices lined up.
export const cashRegister: Scene = (stage) => {
  stage.island([-1, -0.8], [7.8, 6], PAINT.lilac, 2.4);
  stage.box([0, 0.2, 0], [6, 1.9, 1.2], PAINT.brick);
  stage.box([-0.15, 0.05, 1.2], [6.3, 2.2, 0.18], PAINT.cream);
  stage.box([0.5, 0.6, 1.38], [2.6, 1.3, 0.8], PAINT.sun);
  stage.box([0.7, 0.6, 2.18], [2.2, 0.35, 1.3], PAINT.sun);
  stage.box([0.95, 0.95, 2.5], [1.7, 0.05, 0.7], PAINT.night);
  [0, 1, 2].forEach((digit) => {
    stage.box([1.15 + digit * 0.5, 1, 2.65], [0.28, 0.04, 0.4], PAINT.mint);
  });
  [0, 1].forEach((row) => {
    [0, 1, 2, 3].forEach((key) => {
      stage.box([0.75 + key * 0.56, 1.05 + row * 0.4, 2.18], [0.38, 0.28, 0.16], PAINT.paper);
    });
  });
  stage.box([4, 1, 1.38], [1.2, 0.8, 0.5], PAINT.sky);
  stage.box([4.15, 1.8, 0.35], [0.9, 0.05, 1.5], PAINT.paper);
  [0, 1, 2, 3].forEach((line) => {
    stage.box([4.25, 1.85, 0.55 + line * 0.32], [0.35, 0.02, 0.1], PAINT.night);
    stage.box([4.72, 1.85, 0.55 + line * 0.32], [0.24, 0.02, 0.1], PAINT.brick);
  });
  stage.person([2.2, 4, 0], 0.95, GREEN);
};

// A podium: somebody put the list in order, and only three go up.
export const podium: Scene = (stage) => {
  stage.island([-1, -0.8], [7.8, 6], PAINT.mint, 2.4);
  [
    { x: 0.3, height: 1.4, paint: PAINT.sky, look: BLUE },
    { x: 2.1, height: 2.2, paint: PAINT.sun, look: RED },
    { x: 3.9, height: 0.9, paint: PAINT.rose, look: PURPLE },
  ].forEach(({ x, height, paint, look }) => {
    stage.box([x, 0.4, 0], [1.75, 1.7, height], paint);
    stage.person([x + 0.8, 1.2, height], 1, look);
  });
  stage.flag([3, 0.5, 2.2], 2.3, FLAG_GOLD);
  [GREEN, YELLOW, BLUE, RED].forEach((look, place) => {
    stage.person([0.6 + place * 1.4, 3.9 + (place % 2) * 0.3, 0], 0.75, look);
  });
};

// A cabinet of cards: nobody counts drawers, the label says which one to open.
export const cardCabinet: Scene = (stage) => {
  stage.island([-1, -0.8], [7.4, 6], PAINT.sky, 2.4);
  stage.box([0.2, 0.2, 0], [4.8, 1.7, 4], PAINT.brick);
  stage.box([0, 0, 4], [5.2, 2.1, 0.22], PAINT.cream);
  [0, 1, 2].forEach((row) => {
    [0, 1, 2].forEach((column) => {
      const open = row === 1 && column === 1;
      const x = 0.45 + column * 1.5;
      const z = 0.3 + row * 1.22;
      const depth = open ? 1.2 : 0.1;
      stage.box([x, 1.9, z], [1.3, depth, open ? 0.75 : 1], open ? PAINT.sun : PAINT.rose);
      if (open) {
        [PAINT.paper, PAINT.mint, PAINT.paper].forEach((paint, card) => {
          stage.box([x + 0.15, 2.05 + card * 0.32, z + 0.75], [1, 0.08, 0.42], paint);
        });
      }
      stage.box([x + 0.35, 1.9 + depth, z + 0.3], [0.6, 0.04, 0.3], PAINT.paper);
    });
  });
  stage.person([4.9, 3.9, 0], 1, YELLOW);
};
