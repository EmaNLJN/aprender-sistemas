import { DARKNESS, LAMP, PAINT, type Scene } from '../../../../shared/ui/miniature';
import { BLUE, FLAG_GOLD, GREEN, PURPLE, RED, YELLOW } from './looks';

// The whole map is a wall of books; the note on the fridge has the page everybody asks for.
export const fridgeNotes: Scene = (stage) => {
  stage.island([-0.9, -0.8], [8, 6], PAINT.cream, 2.4);
  stage.box([3.2, 0, 0], [3.4, 1.2, 4.4], PAINT.brick);
  [0, 1, 2, 3].forEach((shelf) => {
    [PAINT.sky, PAINT.mint, PAINT.lilac, PAINT.paper, PAINT.rose].forEach((paint, book) => {
      const height = 0.6 + ((shelf + book) % 3) * 0.1;
      stage.box([3.45 + book * 0.6, 1.2, 0.25 + shelf * 1.05], [0.5, 0.16, height], paint);
    });
  });
  stage.box([0, 0, 0], [2.4, 2, 2.6], PAINT.sky);
  stage.box([0, 0, 2.7], [2.4, 2, 1.7], PAINT.sky);
  stage.box([0.2, 2, 1.3], [0.12, 0.12, 0.9], PAINT.paper);
  stage.box([0.2, 2, 3], [0.12, 0.12, 0.7], PAINT.paper);
  stage.box([0.8, 2, 3.1], [0.65, 0.06, 0.8], PAINT.sun);
  stage.box([1.6, 2, 3.4], [0.5, 0.06, 0.5], PAINT.rose);
  stage.box([1.2, 2, 1.5], [0.6, 0.06, 0.6], PAINT.mint);
  stage.person([1.3, 3.3, 0], 0.95, RED);
};

// The customs of the memory: a barrier, a light for each permission, and somebody who has to ask.
export const customsGate: Scene = (stage) => {
  stage.island([-0.9, -0.8], [8.2, 6.4], PAINT.mint, 2.4);
  stage.box([-0.4, 1.9, 0], [7.4, 1.9, 0.1], PAINT.paper);
  stage.box([0.2, 0, 0], [2.6, 1.6, 2.6], PAINT.lilac);
  stage.box([0, -0.2, 2.6], [3, 2, 0.24], PAINT.brick);
  stage.box([0.6, 1.6, 1.1], [1.6, 0.06, 1], PAINT.night);
  stage.person([1.3, 1.62, 0.8], 0.6, BLUE);
  stage.box([4.3, 0.6, 0], [0.24, 0.24, 1.6], PAINT.cream);
  stage.box([4, 0.45, 1.6], [0.8, 0.5, 2.1], PAINT.night);
  [PAINT.mint, PAINT.sun, PAINT.brick].forEach((paint, light) => {
    stage.box([4.17, 0.95, 1.8 + light * 0.62], [0.46, 0.1, 0.46], paint);
  });
  stage.box([3.1, 1.75, 0], [0.4, 0.4, 1.1], PAINT.brick);
  [PAINT.paper, PAINT.brick, PAINT.paper, PAINT.brick].forEach((paint, piece) => {
    stage.box([3.22, 2.15 + piece * 0.6, 0.85], [0.16, 0.6, 0.18], paint);
  });
  stage.person([1.5, 3.1, 0.1], 0.95, YELLOW);
  stage.box([0.6, 3.2, 0.1], [0.6, 0.35, 0.5], PAINT.rose);
  stage.person([5.4, 2.9, 0.1], 0.95, GREEN);
};

// Fifty thousand seats were promised, and three people came: only their seats are really there.
export const emptyStadium: Scene = (stage) => {
  stage.island([-1, -0.8], [8.6, 7.2], PAINT.leaf, 2.4);
  [3, 2, 1, 0].forEach((step) => {
    const y = (3 - step) * 0.8;
    stage.box([0, y, 0], [6.4, 0.8, 0.5 + step * 0.65], PAINT.paper);
    for (let seat = 0; seat < 8; seat += 1) {
      const taken = (step === 1 && (seat === 2 || seat === 3)) || (step === 2 && seat === 5);
      const paint = taken ? PAINT.sun : PAINT.mist;
      stage.box([0.12 + seat * 0.79, y + 0.1, 0.5 + step * 0.65], [0.6, 0.5, 0.26], paint);
    }
    if (step === 2) stage.person([4.35, y + 0.4, 2.06], 0.7, PURPLE);
    if (step === 1) {
      stage.person([2, y + 0.4, 1.41], 0.7, RED);
      stage.person([2.8, y + 0.4, 1.41], 0.7, BLUE);
    }
  });
  stage.box([0, 3.8, 0], [6.4, 2.2, 0.08], PAINT.mint);
  stage.box([3.1, 3.8, 0.08], [0.12, 2.2, 0.02], PAINT.paper);
  stage.box([2.6, 4.5, 0.08], [1.1, 0.1, 0.02], PAINT.paper);
  stage.box([2.6, 5.2, 0.08], [1.1, 0.1, 0.02], PAINT.paper);
};

// Every table of the bar is taken, and somebody new is at the door: who has to leave?
export const fullBar: Scene = (stage) => {
  stage.island([-1, -0.8], [8.6, 7], PAINT.rose, 2.4);
  stage.box([0, 0, 0], [6, 0.4, 3.2], PAINT.cream);
  stage.box([0.4, 0.4, 1.7], [3.4, 0.4, 0.14], PAINT.brick);
  [PAINT.sky, PAINT.mint, PAINT.sun, PAINT.lilac, PAINT.sky].forEach((paint, bottle) => {
    stage.box([0.6 + bottle * 0.62, 0.45, 1.84], [0.26, 0.26, 0.7], paint);
  });
  stage.door('left', [4.6, 0.4, 0], [1, 2], PAINT.brick.top, LAMP);
  const tables = [
    { x: 0.4, y: 1.8, look: GREEN },
    { x: 2.6, y: 1.8, look: PURPLE },
    { x: 0.4, y: 4, look: BLUE },
    { x: 2.6, y: 4, look: YELLOW },
  ];
  tables.forEach(({ x, y, look }, table) => {
    stage.person([x + 0.5, y, 0], 0.8, look);
    stage.box([x + 0.4, y + 0.75, 0], [0.24, 0.24, 0.6], PAINT.night);
    stage.box([x, y + 0.4, 0.6], [1.1, 0.95, 0.14], PAINT.paper);
    stage.box([x + 0.4, y + 0.7, 0.74], [0.26, 0.26, 0.26], table === 3 ? PAINT.mist : PAINT.brick);
  });
  stage.person([5.3, 2.4, 0], 0.95, RED);
};

// A cake cut always down the middle: a half, a quarter, and two eighths, one of them taken.
export const cakeInHalves: Scene = (stage) => {
  stage.island([-1, -0.8], [7.4, 6], PAINT.sky, 2.4);
  stage.box([0.3, 0.3, 0], [0.3, 0.3, 1.3], PAINT.brick);
  stage.box([5, 0.3, 0], [0.3, 0.3, 1.3], PAINT.brick);
  stage.box([0.3, 2.6, 0], [0.3, 0.3, 1.3], PAINT.brick);
  stage.box([5, 2.6, 0], [0.3, 0.3, 1.3], PAINT.brick);
  stage.box([0, 0, 1.3], [5.6, 3.2, 0.2], PAINT.paper);
  const pieces = [
    { x: 0.2, size: 2.3, cherries: 2 },
    { x: 2.75, size: 1.15, cherries: 1 },
    { x: 4.15, size: 0.5, cherries: 0 },
  ];
  pieces.forEach(({ x, size, cherries }) => {
    stage.box([x, 0.5, 1.5], [size, 2.2, 0.55], PAINT.cream);
    stage.box([x, 0.5, 2.05], [size, 2.2, 0.16], PAINT.brick);
    stage.box([x, 0.5, 2.21], [size, 2.2, 0.55], PAINT.cream);
    stage.box([x, 0.5, 2.76], [size, 2.2, 0.24], PAINT.rose);
    for (let cherry = 0; cherry < cherries; cherry += 1) {
      stage.box([x + 0.45 + cherry * 1.05, 1.45, 3], [0.3, 0.3, 0.28], PAINT.brick);
    }
  });
  stage.person([4.4, 4.2, 0], 0.95, GREEN);
  stage.box([3.1, 4.1, 0], [0.5, 0.75, 0.3], PAINT.cream);
  stage.box([3.1, 4.1, 0.3], [0.5, 0.75, 0.14], PAINT.rose);
};

// A computer whose screen shows a computer, whose screen shows another one.
export const nestedScreens: Scene = (stage) => {
  stage.island([-1, -0.8], [8, 5.8], PAINT.lilac, 2.4);
  stage.box([2, 0.3, 0], [2, 1.2, 0.4], PAINT.mist);
  stage.box([0, 0.2, 0.4], [6, 1, 4.6], PAINT.paper);
  stage.box([0.35, 1.2, 0.75], [5.3, 0.06, 3.9], PAINT.night);
  stage.box([1.4, 1.26, 1], [3.4, 0.16, 2.8], PAINT.sky);
  stage.box([1.65, 1.42, 1.25], [2.9, 0.06, 2.3], PAINT.night);
  stage.box([2.25, 1.48, 1.4], [1.7, 0.16, 1.5], PAINT.sun);
  stage.box([2.45, 1.64, 1.6], [1.3, 0.06, 1.1], PAINT.night);
  stage.person([3.1, 1.72, 1.62], 0.42, RED);
  stage.box([1.2, 2.9, 0], [3.4, 1.1, 0.2], PAINT.paper);
  [0, 1, 2, 3, 4, 5].forEach((key) => {
    stage.box([1.35 + key * 0.53, 3.05, 0.2], [0.4, 0.34, 0.12], PAINT.mist);
    stage.box([1.35 + key * 0.53, 3.5, 0.2], [0.4, 0.34, 0.12], key === 4 ? PAINT.sun : PAINT.mist);
  });
  stage.person([5.6, 3.3, 0], 1, BLUE);
};

// Everything the path built, in one place: the notes, the floors, the customs and the kernel on top.
export const wholeMachine: Scene = (stage) => {
  stage.island([-1.2, -1], [9, 7.4], PAINT.mint, 2.6);
  stage.box([1.6, 0, 0], [3.8, 3, 3], PAINT.paper);
  stage.box([1.4, -0.2, 3], [4.2, 3.4, 0.24], PAINT.brick);
  stage.box([2.3, 0.5, 3.24], [2.4, 2, 1.7], PAINT.lilac);
  stage.box([2.1, 0.3, 4.94], [2.8, 2.4, 0.22], PAINT.brick);
  stage.flag([3.5, 1.45, 5.16], 1.6, FLAG_GOLD);
  stage.door('left', [3.1, 2.5, 3.24], [0.8, 1.1], PAINT.lilac.top, LAMP);
  stage.box([-0.4, 0.8, 0], [1.6, 1.8, 2.2], PAINT.sun);
  stage.box([-0.55, 0.65, 2.2], [1.9, 2.1, 0.2], PAINT.cream);
  stage.box([5.8, 0.8, 0], [1.6, 1.8, 2.2], PAINT.sky);
  stage.box([5.65, 0.65, 2.2], [1.9, 2.1, 0.2], PAINT.cream);
  stage.door('left', [0, 2.6, 0], [0.75, 1.3], PAINT.sun.top, LAMP);
  stage.door('left', [6.2, 2.6, 0], [0.75, 1.3], PAINT.sky.top, LAMP);
  [2, 3.1, 4.2].forEach((x, door) => {
    stage.door('left', [x, 3, 0], [0.8, 1.6], PAINT.paper.top, door === 1 ? LAMP : DARKNESS);
  });
  stage.person([1.4, 4.4, 0], 0.9, RED);
  stage.person([3.5, 4.7, 0], 0.9, BLUE);
  stage.person([5.6, 4.4, 0], 0.9, GREEN);
};
