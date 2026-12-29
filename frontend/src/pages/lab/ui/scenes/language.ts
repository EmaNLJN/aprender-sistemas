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

// A building with a lift: the lift knows its own floor, and nobody can take it through the roof.
export const elevator: Scene = (stage) => {
  stage.island([-1, -0.8], [7.4, 6], PAINT.cream, 2.4);
  stage.box([0, 0.2, 0], [4.4, 2, 5.6], PAINT.lilac);
  stage.box([-0.2, 0, 5.6], [4.8, 2.4, 0.26], PAINT.brick);
  stage.box([2.75, 2.2, 0.1], [1.25, 0.08, 5.3], PAINT.night);
  stage.box([2.85, 2.28, 2.15], [1.05, 0.5, 1.45], PAINT.sun);
  stage.box([3, 2.78, 2.3], [0.75, 0.04, 1.1], PAINT.paper);
  [0, 1, 2, 3].forEach((floor) => {
    stage.box([0.45, 2.2, 0.35 + floor * 1.35], [0.75, 0.06, 0.8], PAINT.paper);
    stage.box(
      [1.5, 2.2, 0.35 + floor * 1.35],
      [0.75, 0.06, 0.8],
      floor === 1 ? PAINT.sun : PAINT.sky,
    );
  });
  stage.person([3.3, 3.9, 0], 1, RED);
  stage.person([0.9, 3.7, 0], 0.95, GREEN);
};

// A crossroads: three ways and no other, and a sign that names each one.
export const crossroads: Scene = (stage) => {
  stage.island([-1, -0.8], [8, 6.6], PAINT.leaf, 2.4);
  stage.box([2.6, 2.4, 0], [1.4, 3.2, 0.08], PAINT.paper);
  stage.box([-0.6, 2.4, 0], [3.2, 1.2, 0.08], PAINT.sky);
  stage.box([4, 2.4, 0], [2.6, 1.2, 0.08], PAINT.rose);
  stage.box([2.6, -0.4, 0], [1.4, 2.8, 0.08], PAINT.sun);
  stage.box([1.9, 1.7, 0], [0.22, 0.22, 3.9], PAINT.brick);
  stage.box([0.7, 1.92, 3.1], [1.6, 0.12, 0.55], PAINT.sky);
  stage.box([1.75, 1.92, 2.35], [1.6, 0.12, 0.55], PAINT.rose);
  stage.box([1.2, 1.92, 1.6], [1.5, 0.12, 0.55], PAINT.sun);
  stage.box([5.5, 0.2, 0], [0.9, 0.9, 1.1], PAINT.mint);
  stage.box([-0.5, 0.3, 0], [0.9, 0.9, 0.8], PAINT.mint);
  stage.person([3.2, 4.4, 0.08], 1.05, YELLOW);
};

// The gate of the roller coaster: whoever does not reach the line hears exactly how much is missing.
export const heightGate: Scene = (stage) => {
  stage.island([-1, -0.8], [8, 6], PAINT.mint, 2.4);
  [0.7, 1.5, 2.5, 3.5, 2.9, 1.7, 0.9].forEach((height, pillar) => {
    stage.box([0.2 + pillar * 0.9, 0.2, 0], [0.22, 0.22, height], PAINT.paper);
    stage.box([-0.1 + pillar * 0.9, 0, height], [0.92, 0.6, 0.18], PAINT.brick);
  });
  stage.box([3, -0.05, 3.75], [0.8, 0.7, 0.5], PAINT.sun);
  stage.box([0.8, 2.2, 0], [0.3, 0.3, 2.6], PAINT.night);
  [0, 1, 2, 3].forEach((mark) => {
    stage.box([0.84, 2.5, 0.35 + mark * 0.55], [0.22, 0.04, 0.16], PAINT.paper);
  });
  stage.box([1.1, 2.25, 1.75], [2.1, 0.2, 0.2], PAINT.brick);
  stage.box([4.6, 2, 0], [0.2, 0.2, 1.5], PAINT.night);
  stage.box([4, 1.95, 1.5], [1.5, 0.16, 1], PAINT.sun);
  stage.box([4.25, 2.11, 1.95], [1, 0.03, 0.14], PAINT.night);
  stage.box([4.25, 2.11, 1.68], [0.65, 0.03, 0.14], PAINT.night);
  stage.person([1.9, 3.2, 0], 0.75, GREEN);
  stage.person([3.3, 3.4, 0], 1.1, RED);
};

// A machine that only counts: the rule is a card, and anybody can hand it another one.
export const ruleMachine: Scene = (stage) => {
  stage.island([-1, -0.8], [7.8, 6], PAINT.lilac, 2.4);
  stage.box([0.4, 0.3, 0], [3.8, 1.8, 2.6], PAINT.sky);
  stage.box([0.2, 0.1, 2.6], [4.2, 2.2, 0.24], PAINT.cream);
  stage.box([1.2, 0.6, 2.84], [1.8, 1.1, 0.5], PAINT.brick);
  stage.box([1.45, 0.8, 3.34], [1.3, 0.7, 0.35], PAINT.night);
  stage.box([0.8, 2.1, 1.5], [1.3, 0.08, 0.7], PAINT.night);
  stage.box([1, 2.18, 1.7], [0.3, 0.03, 0.32], PAINT.mint);
  stage.box([1.5, 2.18, 1.7], [0.3, 0.03, 0.32], PAINT.mint);
  stage.box([2.6, 2.1, 1.1], [1.2, 0.08, 0.2], PAINT.night);
  stage.box([2.75, 2.15, 1.15], [0.9, 0.9, 0.08], PAINT.sun);
  stage.box([5.1, 0.6, 0], [1.1, 0.9, 0.8], PAINT.brick);
  [PAINT.rose, PAINT.mint, PAINT.sun].forEach((paint, card) => {
    stage.box([5.2, 0.7 + card * 0.04, 0.8 + card * 0.12], [0.9, 0.65, 0.09], paint);
  });
  stage.person([3.2, 3.9, 0], 1, BLUE);
};

// A conveyor belt: boxes come one by one, and each arch does a single thing to them.
export const stationBelt: Scene = (stage) => {
  stage.island([-1, -0.8], [8.4, 5.6], PAINT.mint, 2.4);
  [0.2, 2.9, 5.6].forEach((x) => {
    stage.box([x, 1, 0], [0.3, 1.2, 0.8], PAINT.night);
  });
  stage.box([-0.5, 0.9, 0.8], [7, 1.4, 0.22], PAINT.mist);
  stage.box([-0.1, 1.25, 1.02], [0.8, 0.7, 0.65], PAINT.cream);
  stage.box([1.5, 0.7, 0], [0.3, 0.25, 2.4], PAINT.sky);
  stage.box([1.5, 2.3, 0], [0.3, 0.25, 2.4], PAINT.sky);
  stage.box([1.4, 0.6, 2.4], [0.5, 2.05, 0.3], PAINT.sky);
  stage.box([2.5, 1.25, 1.02], [0.8, 0.7, 0.65], PAINT.cream);
  stage.box([2.5, 1.95, 1.2], [0.8, 0.03, 0.3], PAINT.sun);
  stage.box([4, 0.7, 0], [0.3, 0.25, 2.4], PAINT.rose);
  stage.box([4, 2.3, 0], [0.3, 0.25, 2.4], PAINT.rose);
  stage.box([3.9, 0.6, 2.4], [0.5, 2.05, 0.3], PAINT.rose);
  stage.box([5.1, 1.25, 1.02], [0.8, 0.7, 0.65], PAINT.brick);
  stage.box([5.1, 1.95, 1.2], [0.8, 0.03, 0.3], PAINT.sun);
  stage.person([2.6, 3.5, 0], 1, PURPLE);
};

// A row of equal sockets: a lamp, a radio and a fan have nothing in common but the plug.
export const sockets: Scene = (stage) => {
  stage.island([-1, -0.8], [8, 6], PAINT.cream, 2.4);
  stage.box([-0.2, 0, 0], [6.4, 0.5, 3.4], PAINT.sky);
  [0.5, 2.6, 4.7].forEach((x) => {
    stage.box([x, 0.5, 1.9], [0.8, 0.06, 0.8], PAINT.paper);
    stage.box([x + 0.2, 0.56, 2.15], [0.12, 0.03, 0.3], PAINT.night);
    stage.box([x + 0.48, 0.56, 2.15], [0.12, 0.03, 0.3], PAINT.night);
    stage.box([x + 0.33, 0.6, 0.1], [0.12, 0.08, 1.85], PAINT.night);
    stage.box([x + 0.33, 0.6, 0], [0.12, 1, 0.08], PAINT.night);
  });
  stage.box([0.7, 1.7, 0], [0.6, 0.5, 0.14], PAINT.brick);
  stage.box([0.92, 1.88, 0.14], [0.16, 0.16, 0.9], PAINT.brick);
  stage.box([0.6, 1.6, 1.04], [0.8, 0.75, 0.6], PAINT.sun);
  stage.box([2.4, 1.6, 0], [1.4, 0.7, 0.95], PAINT.rose);
  stage.box([2.55, 2.3, 0.25], [0.45, 0.03, 0.45], PAINT.night);
  stage.box([3.15, 2.3, 0.3], [0.45, 0.03, 0.12], PAINT.paper);
  stage.box([5, 1.75, 0], [0.5, 0.5, 0.8], PAINT.mint);
  stage.box([4.6, 1.7, 0.8], [1.3, 0.4, 1.3], PAINT.mint);
  stage.box([4.8, 2.1, 1], [0.9, 0.04, 0.9], PAINT.paper);
  stage.person([3, 4.1, 0], 1, RED);
};

// A mailbox, a paper that goes in, another that comes out, and a clock that times it all.
export const letterDesk: Scene = (stage) => {
  stage.island([-1, -0.8], [7.8, 6], PAINT.rose, 2.4);
  stage.box([0.4, 0.4, 0], [0.4, 0.4, 1.3], PAINT.night);
  stage.box([-0.2, 0.1, 1.3], [1.7, 1.1, 1.7], PAINT.brick);
  stage.box([-0.3, 0, 3], [1.9, 1.3, 0.22], PAINT.brick);
  stage.box([0.1, 1.2, 2.3], [1.1, 0.05, 0.2], PAINT.night);
  stage.box([0.25, 1.2, 2.36], [0.8, 0.75, 0.06], PAINT.paper);
  stage.box([2.8, 0.3, 0], [2.9, 1.7, 1.2], PAINT.cream);
  stage.box([3, 0.6, 1.2], [1.2, 1, 0.55], PAINT.sky);
  stage.box([3.15, 1.6, 1.35], [0.9, 0.7, 0.05], PAINT.paper);
  stage.box([4.7, 0.6, 1.2], [0.7, 0.3, 0.3], PAINT.night);
  stage.box([4.45, 0.55, 1.5], [1.2, 0.35, 1.25], PAINT.sun);
  stage.box([4.6, 0.9, 1.65], [0.9, 0.04, 0.95], PAINT.paper);
  stage.box([5.01, 0.94, 2.1], [0.09, 0.03, 0.42], PAINT.night);
  stage.box([5.01, 0.94, 2.08], [0.36, 0.03, 0.09], PAINT.night);
  stage.person([1.6, 3.5, 0], 1, GREEN);
};

// A kitchen with three cooks at once, and a single key on the wall for the only oven.
export const kitchen: Scene = (stage) => {
  stage.island([-1, -0.8], [8.4, 6.4], PAINT.sky, 2.4);
  stage.box([-0.2, 0, 0], [6.8, 0.4, 3], PAINT.cream);
  stage.box([2.5, 0.4, 0], [1.6, 1.1, 1.7], PAINT.night);
  stage.box([2.7, 1.5, 0.35], [1.2, 0.05, 0.8], PAINT.sun);
  stage.box([3.1, 0.4, 2.2], [0.4, 0.08, 0.4], PAINT.brick);
  [
    { x: 0, paint: PAINT.brick, look: RED },
    { x: 2.4, paint: PAINT.leaf, look: BLUE },
    { x: 4.8, paint: PAINT.lilac, look: YELLOW },
  ].forEach(({ x, paint, look }) => {
    stage.person([x + 0.8, 2.3, 0], 0.95, look);
    stage.box([x, 3, 0], [1.7, 0.95, 0.85], PAINT.paper);
    stage.box([x + 0.4, 3.2, 0.85], [0.8, 0.55, 0.42], paint);
    stage.box([x + 0.5, 3.28, 1.27], [0.6, 0.38, 0.05], PAINT.sun);
  });
};

// The shop is finished: door, window, awning and flag, each piece made before on its own.
export const smallShop: Scene = (stage) => {
  stage.island([-1, -0.8], [7.8, 6.4], PAINT.leaf, 2.4);
  stage.box([0.2, 0.2, 0], [5, 2.4, 3.2], PAINT.cream);
  stage.box([0, 0, 3.2], [5.4, 2.8, 0.26], PAINT.brick);
  stage.box([1, 0.7, 3.46], [2.6, 1, 0.9], PAINT.sun);
  stage.box([1.3, 1.7, 3.7], [2, 0.04, 0.4], PAINT.paper);
  stage.box([3.6, 2.6, 0], [1.1, 0.08, 2.1], PAINT.brick);
  stage.box([3.75, 2.68, 1.1], [0.8, 0.03, 0.75], PAINT.sky);
  stage.box([0.6, 2.6, 0.8], [2.5, 0.08, 1.3], PAINT.sky);
  [PAINT.brick, PAINT.sun, PAINT.lilac, PAINT.mint].forEach((paint, jar) => {
    stage.box([0.8 + jar * 0.56, 2.68, 0.85], [0.4, 0.12, 0.5], paint);
  });
  [0, 1, 2, 3, 4, 5, 6].forEach((stripe) => {
    const paint = stripe % 2 === 0 ? PAINT.brick : PAINT.paper;
    stage.box([0.3 + stripe * 0.68, 2.6, 2.45], [0.68, 0.8, 0.16], paint);
  });
  stage.flag([4.6, 0.6, 3.46], 1.9, FLAG_GOLD);
  stage.person([4.1, 3.9, 0], 1, RED);
  stage.person([1.6, 4.1, 0], 0.95, GREEN);
  stage.box([2.4, 4.3, 0], [0.6, 0.4, 0.45], PAINT.sun);
};
