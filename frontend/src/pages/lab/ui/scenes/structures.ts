import {
  DARKNESS,
  LAMP,
  PAINT,
  type Paint,
  type Point,
  type Scene,
  type Spot,
  type Stage,
} from '../../../../shared/ui/miniature';
import { BLUE, FLAG_GOLD, FLAG_RED, GREEN, PURPLE, RED, YELLOW } from './looks';

const LIST_STYLES = [
  { height: 2.6, paint: PAINT.rose },
  { height: 3.3, paint: PAINT.lilac },
  { height: 4.1, paint: PAINT.mint },
  { height: 2.9, paint: PAINT.sun },
];

export const listTower = (index: number) => ({
  x: 0.1 + index * 2.05,
  ...LIST_STYLES[index % LIST_STYLES.length],
});

export function listDoor(stage: Stage, index: number, inside: string): void {
  const { x, paint } = listTower(index);
  stage.door('left', [x + 0.5, 1.6, 0], [0.85, 1.45], paint.top, inside);
}

// One numbered tower per value, with nobody in front: the exercise about the list plays on it.
export function listRow(stage: Stage, values: readonly number[], litIndex?: number): void {
  stage.island([-1.1, -0.6], [values.length * 2.05 + 2, 4], PAINT.cream, 3.2);
  values.forEach((value, index) => {
    const { x, height, paint } = listTower(index);
    const roof = height + 0.16;
    const ornament = index % LIST_STYLES.length;
    stage.box([x, 0, 0], [1.85, 1.6, height], paint);
    stage.box([x - 0.08, -0.08, height], [2.01, 1.76, 0.16], paint);
    listDoor(stage, index, index === litIndex ? LAMP : DARKNESS);
    stage.sign('left', [x + 0.925, 1.6, 1.85], String(value), 0.52);
    if (ornament === 0) stage.dome([x + 0.92, 0.8, roof], 0.62, PAINT.brick);
    if (ornament === 1)
      for (const [dx, dy] of [
        [0, 0],
        [1.45, 0],
        [0, 1.2],
        [1.45, 1.2],
      ])
        stage.box([x + dx, dy, roof], [0.4, 0.4, 0.35], paint);
    if (ornament === 2) {
      stage.box([x + 0.42, 0.3, roof], [1, 1, 0.8], paint);
      stage.door('left', [x + 0.72, 1.3, roof], [0.4, 0.6], paint.top);
      stage.flag([x + 0.92, 0.8, roof + 0.8], 1.5, FLAG_RED);
    }
    if (ornament === 3) stage.dome([x + 0.92, 0.8, roof], 0.62, PAINT.sky);
  });
}

export const lists: Scene = (stage) => {
  listRow(stage, [31, 8, 45, 12], 2);
  stage.person([2.1, 2.7, 0], 0.9, RED);
};

export const stacks: Scene = (stage) => {
  stage.island([-0.8, -0.8], [4.6, 4.6], PAINT.cream, 2.4);
  [PAINT.sky, PAINT.lilac, PAINT.rose, PAINT.sun].forEach((paint, floor) => {
    const inset = floor * 0.18;
    const width = 3 - 2 * inset;
    const z = floor * 1.27;
    stage.box([inset, inset, z], [width, width, 1.15], paint);
    stage.box([inset - 0.08, inset - 0.08, z + 1.15], [width + 0.16, width + 0.16, 0.12], paint);
    stage.door('left', [1.2, inset + width, z], [0.6, 0.85], paint.top);
    stage.arch('right', [inset + width, 1.72, z + 0.3], 0.44, 0.55, DARKNESS);
  });
  stage.person([1.5, 1.6, 5.08], 0.75, GREEN);
};

export const queues: Scene = (stage) => {
  stage.island([-0.5, -0.2], [8.8, 2.6], PAINT.mint, 1.6);
  stage.box([6.6, 0.1, 0], [1.5, 2, 3], PAINT.rose);
  stage.box([6.5, 0, 3], [1.7, 2.2, 0.16], PAINT.rose);
  stage.dome([7.35, 1.1, 3.16], 0.65, PAINT.brick);
  stage.door('left', [6.95, 2.1, 0], [0.8, 1.4], PAINT.rose.top);
  [PURPLE, GREEN, YELLOW, BLUE, RED].forEach((look, place) => {
    stage.person([0.4 + place * 1.3, 1.2, 0], 0.95, look);
  });
};

export const hashing: Scene = (stage) => {
  const lit = new Set(['1-0', '3-2', '0-2']);
  stage.island([-0.8, -0.6], [6.2, 3.4], PAINT.lilac, 2.4);
  stage.box([0, 0, 0], [4.6, 1.5, 4.3], PAINT.sky);
  stage.box([-0.1, -0.1, 4.3], [4.8, 1.7, 0.16], PAINT.sky);
  for (let row = 0; row < 3; row += 1)
    for (let column = 0; column < 4; column += 1)
      stage.door(
        'left',
        [0.2 + column * 1.1, 1.5, 0.15 + row * 1.38],
        [0.86, 1.15],
        PAINT.sky.top,
        lit.has(`${column}-${row}`) ? LAMP : DARKNESS,
      );
  stage.flag([0.4, 0.6, 4.46], 1.4, FLAG_RED);
  stage.person([3.2, 2.2, 0], 0.85, YELLOW);
};

export const binaryTree: Scene = (stage) => {
  const tower = (x: number, y: number, height: number, width: number, paint = PAINT.rose) => {
    stage.box([x, y, -1.2], [width, width, height + 1.2], paint);
    stage.box([x - 0.07, y - 0.07, height], [width + 0.14, width + 0.14, 0.14], paint);
    stage.door('left', [x + width / 2 - 0.3, y + width, height - 1], [0.6, 0.85], paint.top);
  };
  const flight = { count: 6, width: 0.8, run: 0.35, rise: 0.36 } as const;
  tower(0, 0, 4.6, 1.7);
  stage.flag([0.85, 0.85, 4.74], 1.4, FLAG_GOLD);
  stage.stairs([1.7, 0.45, 1.05], { ...flight, towards: 'right' }, PAINT.cream);
  stage.stairs([0.45, 1.7, 1.05], { ...flight, towards: 'left' }, PAINT.cream);
  tower(3.8, 0.1, 2.3, 1.5, PAINT.sky);
  tower(0.1, 3.8, 2.3, 1.5, PAINT.sun);
  stage.person([4.5, 0.8, 2.44], 0.75, RED);
};

// Whoever looks for the 60 goes right at the 50: the whole left side is out of the search.
export const searchTree: Scene = (stage) => {
  const tower = (
    x: number,
    y: number,
    height: number,
    number: string,
    paint: Paint,
    lit: string,
  ) => {
    stage.box([x, y, -1.2], [1.7, 1.7, height + 1.2], paint);
    stage.box([x - 0.07, y - 0.07, height], [1.84, 1.84, 0.14], paint);
    stage.door('left', [x + 0.5, y + 1.7, height - 2.1], [0.7, 0.95], paint.top, lit);
    stage.sign('left', [x + 0.85, y + 1.7, height - 0.75], number, 0.6);
  };
  const flight = { count: 6, width: 0.8, run: 0.35, rise: 0.36 } as const;
  tower(0, 0, 4.6, '50', PAINT.lilac, LAMP);
  stage.dome([0.85, 0.85, 4.74], 0.62, PAINT.brick);
  stage.stairs([1.7, 0.45, 1.05], { ...flight, towards: 'right' }, PAINT.cream);
  stage.stairs([0.45, 1.7, 1.05], { ...flight, towards: 'left' }, PAINT.mist);
  tower(3.8, 0, 2.3, '70', PAINT.sun, LAMP);
  tower(0, 3.8, 2.3, '30', PAINT.mist, DARKNESS);
  stage.person([2.5, 0.75, 2.5], 0.75, GREEN);
};

// The same weight on each side: a beam that rests on the one in the middle.
export const balance: Scene = (stage) => {
  const house = (x: number, paint: Paint, roof: Paint) => {
    stage.box([x, 0.2, 2.9], [1.6, 1.6, 1.7], paint);
    stage.box([x - 0.07, 0.13, 4.6], [1.74, 1.74, 0.14], paint);
    stage.door('left', [x + 0.5, 1.8, 2.9], [0.6, 0.95], paint.top);
    stage.dome([x + 0.8, 1, 4.74], 0.55, roof);
  };
  stage.island([1.2, -0.7], [4.6, 3.4], PAINT.cream, 2);
  stage.box([2.7, 0.2, 0], [1.6, 1.6, 0.9], PAINT.brick);
  stage.box([3, 0.5, 0.9], [1, 1, 1.7], PAINT.brick);
  stage.box([-0.4, 0.1, 2.6], [7.8, 1.8, 0.3], PAINT.cream);
  house(-0.2, PAINT.mint, PAINT.sky);
  stage.person([3.5, 1, 2.9], 0.9, RED);
  house(5.6, PAINT.sky, PAINT.sun);
};

// Each station has as many floors as lines stop at it, and a bridge joins those of the same line.
export const skipList: Scene = (stage) => {
  const lines = [3, 1, 2, 1, 3];
  const paints = [PAINT.sun, PAINT.mint, PAINT.lilac];
  const gap = 1.75;
  const floor = 1.35;
  const station = (index: number) => {
    for (let line = 0; line < lines[index]!; line += 1) {
      stage.box([index * gap, 0, line * floor], [1.15, 1.3, floor - 0.12], paints[line]!);
      stage.box(
        [index * gap - 0.06, -0.06, (line + 1) * floor - 0.12],
        [1.27, 1.42, 0.12],
        paints[line]!,
      );
      stage.door('left', [index * gap + 0.32, 1.3, line * floor], [0.5, 0.8], paints[line]!.top);
    }
  };
  const bridge = (from: number, to: number, line: number) =>
    stage.box(
      [from * gap + 1.21, 0.4, line * floor],
      [(to - from) * gap - 1.27, 0.5, 0.16],
      paints[line]!,
    );
  stage.island([-0.7, -0.7], [9.6, 3.4], PAINT.cream, 2);
  station(0);
  station(1);
  bridge(0, 2, 1);
  station(2);
  station(3);
  bridge(2, 4, 1);
  bridge(0, 4, 2);
  station(4);
  stage.person([4.1, 0.65, 2.86], 0.75, RED);
  stage.flag([7.55, 0.6, 4.05], 1.2, FLAG_RED);
};

// An archive of three floors: whoever looks for a file opens one drawer on each, the lit ones.
export const bTree: Scene = (stage) => {
  const drawer = (x: number, y: number, z: number, paint: Paint, lit: boolean) => {
    const panel = (left: number, low: number, width: number, height: number, fill: string) =>
      stage.face(
        [
          [x + left, y, z + low],
          [x + left + width, y, z + low],
          [x + left + width, y, z + low + height],
          [x + left, y, z + low + height],
        ],
        fill,
      );
    panel(0.1, 0.18, 1.1, 0.85, lit ? LAMP : paint.top);
    panel(0.42, 0.56, 0.46, 0.12, paint.right);
  };
  const floor = (count: number, x: number, z: number, depth: number, lit: number, paint: Paint) => {
    const back = (2.6 - depth) / 2;
    stage.box([x, back, z], [count * 1.3, depth, 1.2], paint);
    stage.box([x - 0.08, back - 0.08, z + 1.2], [count * 1.3 + 0.16, depth + 0.16, 0.14], paint);
    for (let index = 0; index < count; index += 1)
      drawer(x + index * 1.3, back + depth, z, paint, index === lit);
  };
  stage.island([-0.8, -0.7], [8.1, 4.9], PAINT.cream, 2.2);
  floor(5, 0, 0, 2.6, 3, PAINT.sky);
  floor(3, 1.3, 1.34, 1.9, 1, PAINT.mint);
  floor(1, 2.6, 2.68, 1.2, 0, PAINT.rose);
  stage.flag([3.25, 1.3, 4.02], 1.2, FLAG_GOLD);
  stage.person([1.9, 3.5, 0], 0.9, PURPLE);
};

// «sol» and «sopa» share their beginning: the path forks after it, and a dome marks each word.
export const trie: Scene = (stage) => {
  const letter = (x: number, y: number, text: string, paint: Paint) => {
    stage.box([x, y, 0], [1.35, 1.35, 1.25], paint);
    stage.box([x - 0.06, y - 0.06, 1.25], [1.47, 1.47, 0.12], paint);
    stage.sign('left', [x + 0.68, y + 1.35, 0.35], text, 0.85);
  };
  const path = (x: number, y: number, width: number, depth: number) =>
    stage.box([x, y, 0], [width, depth, 0.22], PAINT.sun);
  stage.island([-0.7, -0.7], [9.3, 6.7], PAINT.cream, 2.4);
  letter(0, 1.6, 'S', PAINT.lilac);
  path(1.35, 2.05, 0.85, 0.5);
  path(4.1, 0.45, 0.6, 0.5);
  letter(4.7, 0, 'L', PAINT.mint);
  stage.dome([5.38, 0.68, 1.37], 0.42, PAINT.brick);
  path(3.6, 0.45, 0.5, 4.3);
  letter(2.2, 1.6, 'O', PAINT.lilac);
  path(4.1, 4.25, 0.6, 0.5);
  letter(4.7, 3.9, 'P', PAINT.sky);
  path(6.05, 4.35, 0.65, 0.5);
  letter(6.7, 3.9, 'A', PAINT.sky);
  stage.dome([7.38, 4.58, 1.37], 0.42, PAINT.brick);
  stage.person([0.7, 2.25, 1.37], 0.8, BLUE);
};

// Each block rests on the two it was made from. One of the pieces below changed, and the change reaches the top.
export const merkle: Scene = (stage) => {
  const block = (x: number, z: number, width: number, paint: Paint) =>
    stage.box([x, 1.2, z], [width, 2.2, 1.15], paint);
  stage.island([-0.8, -0.2], [9.2, 5], PAINT.cream, 2.4);
  [PAINT.sky, PAINT.sky, PAINT.brick, PAINT.sky].forEach((paint, i) =>
    block(i * 1.9, 0, 1.7, paint),
  );
  block(0.4, 1.15, 2.8, PAINT.lilac);
  block(4.2, 1.15, 2.8, PAINT.brick);
  block(1.9, 2.3, 3.7, PAINT.brick);
  stage.dome([3.75, 2.3, 3.45], 0.55, PAINT.sun);
  stage.person([1.2, 4.1, 0], 0.9, BLUE);
};

// Every block carries a small tree on its roof, and a link ties it to the one before.
export const blockchain: Scene = (stage) => {
  const link = (y: number) => {
    stage.box([0.55, y, 0.45], [0.3, 1.5, 0.35], PAINT.sun);
    stage.box([1.45, y, 0.45], [0.3, 1.5, 0.35], PAINT.sun);
  };
  const block = (y: number, paint: Paint) => {
    stage.box([0, y, 0], [2.3, 1.8, 1.4], paint);
    stage.box([0.15, y + 0.5, 1.4], [0.9, 0.75, 0.45], PAINT.cream);
    stage.box([1.25, y + 0.5, 1.4], [0.9, 0.75, 0.45], PAINT.cream);
    stage.box([0.6, y + 0.5, 1.85], [1.1, 0.75, 0.45], PAINT.brick);
  };
  stage.island([-0.8, -0.7], [4.4, 10], PAINT.cream, 2.4);
  block(0, PAINT.lilac);
  link(1.8);
  block(3.3, PAINT.mint);
  link(5.1);
  block(6.6, PAINT.sky);
  stage.person([2.9, 5.7, 0], 0.9, BLUE);
};

function house(stage: Stage, x: number, paint: Paint, inside: string, number?: number): void {
  const [end, middle] = [x + 1.8, x + 0.9];
  const [front, eaves, ridge] = [1.7, 1.75, 2.55];
  const slope = (edge: number, fill: string) =>
    stage.face(
      [
        [edge, 0, eaves],
        [edge, front, eaves],
        [middle, front, ridge],
        [middle, 0, ridge],
      ],
      fill,
    );
  stage.box([x, 0, 0], [1.8, front, eaves], paint);
  slope(x, PAINT.brick.top);
  slope(end, PAINT.brick.right);
  stage.face(
    [
      [x, front, eaves],
      [end, front, eaves],
      [middle, front, ridge],
    ],
    paint.left,
  );
  stage.door('left', [x + 0.95, front, 0], [0.7, 1.25], paint.top, inside);
  if (number !== undefined) stage.sign('left', [x + 0.5, front, 0.65], String(number), 0.8);
}

const paving = (stage: Stage, [x, y]: Point, [width, depth]: Point) =>
  stage.box([x, y, 0], [width, depth, 0.08], PAINT.sun);

// Memory is a street of numbered houses. The paper in house 1 sends you to house 3.
export const street: Scene = (stage) => {
  stage.island([-0.7, -0.6], [10.1, 5], PAINT.cream, 2.4);
  [PAINT.mint, PAINT.lilac, PAINT.sky].forEach((paint, index) =>
    house(stage, index * 2.3, paint, DARKNESS, index),
  );
  house(stage, 6.9, PAINT.rose, LAMP, 3);
  paving(stage, [3.4, 1.8], [0.4, 1]);
  paving(stage, [3.4, 2.8], [5, 0.4]);
  paving(stage, [8, 1.8], [0.4, 1]);
  stage.person([5.6, 3, 0.08], 0.85, BLUE);
};

// Two people hold the address of the same house: what one changes there, the other sees.
export const sharedHouse: Scene = (stage) => {
  stage.island([-1.2, -0.6], [8.6, 6.2], PAINT.cream, 2.4);
  house(stage, 2.2, PAINT.mint, LAMP);
  paving(stage, [3.3, 1.8], [0.4, 1.1]);
  paving(stage, [0.2, 2.9], [6.6, 0.4]);
  paving(stage, [0.2, 3.3], [0.4, 1]);
  paving(stage, [6.4, 3.3], [0.4, 1]);
  stage.box([-0.3, 4.3, 0], [1.4, 1, 0.3], PAINT.lilac);
  stage.person([0.4, 4.8, 0.3], 1, BLUE);
  stage.box([5.9, 4.3, 0], [1.4, 1, 0.3], PAINT.rose);
  stage.person([6.6, 4.8, 0.3], 1, GREEN);
};

// Every wagon only knows the one hooked behind it; the last one has a flag.
export const train: Scene = (stage) => {
  const wheels = (x: number, length: number) =>
    [0.25, length - 0.65].forEach((offset) =>
      stage.arch('left', [x + offset, 2.2, -0.02], 0.4, 0.32, DARKNESS),
    );
  const wagon = (x: number, paint: Paint) => {
    stage.box([x, 0.8, 0.2], [1.9, 1.4, 1], paint);
    stage.box([x - 0.05, 0.75, 1.2], [2, 1.5, 0.14], PAINT.cream);
    stage.door('left', [x + 0.65, 2.2, 0.45], [0.6, 0.6], paint.top, LAMP);
    wheels(x, 1.9);
  };
  const hook = (x: number) => stage.box([x, 1.35, 0.35], [0.5, 0.3, 0.2], PAINT.sun);
  stage.island([-0.8, -0.3], [10.4, 4.4], PAINT.cream, 2.4);
  stage.box([-0.8, 0.95, 0], [10.4, 0.14, 0.06], PAINT.brick);
  stage.box([-0.8, 1.9, 0], [10.4, 0.14, 0.06], PAINT.brick);
  wagon(0, PAINT.lilac);
  stage.flag([0.25, 1.5, 1.34], 1.2, FLAG_RED);
  hook(1.9);
  wagon(2.4, PAINT.mint);
  hook(4.3);
  wagon(4.8, PAINT.sky);
  hook(6.7);
  stage.box([7.2, 0.8, 0.2], [0.9, 1.4, 1.5], PAINT.brick);
  stage.box([8.1, 0.95, 0.2], [1, 1.1, 0.85], PAINT.brick);
  stage.box([8.5, 1.3, 1.05], [0.4, 0.4, 0.55], PAINT.sun);
  wheels(7.2, 1.9);
  stage.person([3.4, 3.4, 0], 0.85, BLUE);
};

// A tree that holds its own houses: from each fork, one branch to the left and one to the right.
export const treeHouses: Scene = (stage) => {
  const platform = ([x, y, z]: Spot, paint: Paint) => {
    stage.box([x, y, z], [1.7, 1.5, 0.16], PAINT.cream);
    stage.box([x + 0.3, y + 0.25, z + 0.16], [1.1, 0.9, 0.95], paint);
    stage.dome([x + 0.85, y + 0.7, z + 1.11], 0.62, PAINT.leaf);
    stage.door('left', [x + 0.55, y + 1.15, z + 0.16], [0.55, 0.7], paint.top, LAMP);
  };
  stage.island([-0.4, -0.4], [7, 5.4], PAINT.mint, 2.4);
  stage.box([2.75, 1.9, 0], [0.7, 0.7, 2.1], PAINT.brick);
  stage.box([1.1, 2.05, 1.5], [1.7, 0.35, 0.35], PAINT.brick);
  platform([0, 1.6, 1.85], PAINT.sky);
  stage.box([2.95, 2.05, 2.1], [0.35, 0.35, 1.5], PAINT.brick);
  platform([2.3, 1.5, 3.6], PAINT.lilac);
  stage.box([3.4, 2.05, 1], [1.7, 0.35, 0.35], PAINT.brick);
  platform([4.4, 1.6, 1.35], PAINT.rose);
  stage.person([2.2, 3.9, 0], 0.9, BLUE);
};

// Two towers and a plank between them, with no rail: nobody catches who walks past the end.
export const plank: Scene = (stage) => {
  const tower = (x: number, height: number, paint: Paint) => {
    stage.box([x, 0.6, 0], [1.9, 1.9, height], paint);
    stage.box([x - 0.12, 0.48, height], [2.14, 2.14, 0.2], PAINT.cream);
  };
  stage.island([-0.7, -0.2], [3.4, 3.6], PAINT.lilac, 2.4);
  tower(0, 2.6, PAINT.lilac);
  stage.door('left', [0.55, 2.5, 0], [0.8, 1.3], PAINT.lilac.top);
  stage.island([6, -0.2], [3.4, 3.6], PAINT.rose, 2.4);
  tower(6.7, 2.6, PAINT.rose);
  stage.door('left', [7.25, 2.5, 0], [0.8, 1.3], PAINT.rose.top, LAMP);
  stage.box([1.6, 1.35, 2.8], [5.4, 0.42, 0.1], PAINT.sun);
  stage.flag([7.9, 1.2, 2.8], 1.4, FLAG_RED);
  stage.person([4.1, 1.56, 2.9], 0.9, BLUE);
};

// Two cables go into one box and one lamp comes out: the only piece, before all the others.
export const circuit: Scene = (stage) => {
  const post = (y: number, paint: Paint) => {
    stage.box([0, y, 0], [0.9, 0.9, 1.1], paint);
    stage.dome([0.45, y + 0.45, 1.1], 0.36, PAINT.sun);
    stage.box([0.9, y + 0.3, 0.35], [1.9, 0.3, 0.3], PAINT.sun);
  };
  stage.island([-0.7, -0.6], [8.6, 5.2], PAINT.sky, 2.4);
  post(0.4, PAINT.lilac);
  post(2.7, PAINT.rose);
  stage.box([2.8, 0.2, 0], [2.4, 3.6, 1.7], PAINT.cream);
  stage.box([2.68, 0.08, 1.7], [2.64, 3.84, 0.22], PAINT.brick);
  stage.door('left', [3.5, 3.8, 0], [0.9, 1.2], PAINT.night.top);
  stage.box([5.2, 1.75, 0.35], [1.2, 0.3, 0.3], PAINT.sun);
  stage.box([6.4, 1.4, 0], [1, 1, 1.5], PAINT.mint);
  stage.dome([6.9, 1.9, 1.5], 0.42, PAINT.brick);
  stage.person([5.7, 3.7, 0], 0.9, BLUE);
};

// A small factory with four drawers in front, and the orders that wait their turn in a row.
export const tinyMachine: Scene = (stage) => {
  const drawers = [PAINT.rose, PAINT.sun, PAINT.mint, PAINT.sky];
  stage.island([-0.8, -0.6], [8.8, 5.8], PAINT.lilac, 2.4);
  stage.box([2.6, 0, 0], [3.6, 2.4, 2.3], PAINT.cream);
  stage.box([2.48, -0.12, 2.3], [3.84, 2.64, 0.2], PAINT.night);
  stage.box([5.1, 0.7, 2.5], [0.6, 0.6, 1.1], PAINT.brick);
  stage.dome([3.4, 1.2, 2.5], 0.5, PAINT.sun);
  stage.door('left', [4.9, 2.4, 0], [0.8, 1.3], PAINT.night.top, LAMP);
  drawers.forEach((paint, index) => {
    stage.box([2.75 + index * 0.5, 2.4, 0.5 + (index % 2) * 0.75], [0.45, 0.35, 0.55], paint);
  });
  for (const place of [0, 1, 2]) {
    stage.box([-0.3 + place * 0.95, 3.5, 0], [0.7, 0.7, 0.7], drawers[place] ?? PAINT.paper);
  }
  stage.person([4.3, 4.2, 0], 0.9, BLUE);
};

// An old computer as big as a house: a screen with lines of text, and the keys in front of it.
export const console: Scene = (stage) => {
  const lines = [2.6, 1.7, 2.1];
  const keys = [PAINT.rose, PAINT.cream, PAINT.sun, PAINT.cream];
  stage.island([-0.8, -0.6], [7.8, 6], PAINT.mist, 2.4);
  stage.box([0.6, 0, 0], [4.6, 1.8, 0.5], PAINT.cream);
  stage.box([0.4, 0, 0.5], [5, 1.5, 3.2], PAINT.cream);
  stage.box([0.8, 1.5, 0.95], [4.2, 0.08, 2.35], PAINT.night);
  lines.forEach((width, index) => {
    stage.box([1.1, 1.58, 2.7 - index * 0.6], [width, 0.05, 0.24], PAINT.mint);
  });
  stage.box([0.7, 2.7, 0], [4.4, 1.5, 0.3], PAINT.cream);
  keys.forEach((paint, index) => {
    stage.box([0.95 + index * 1.02, 3, 0.3], [0.78, 0.85, 0.24], paint);
  });
  stage.person([5.9, 3.6, 0], 0.9, BLUE);
};

// A tower inside a wall, and the small houses outside: only one gate goes in.
export const ringWall: Scene = (stage) => {
  const house = (x: number, y: number, paint: Paint) => {
    stage.box([x, y, 0], [0.95, 0.95, 0.8], paint);
    stage.box([x - 0.07, y - 0.07, 0.8], [1.09, 1.09, 0.16], PAINT.cream);
  };
  stage.island([-1.6, -1.4], [9.6, 7.4], PAINT.mint, 2.4);
  house(-1, 1.5, PAINT.sky);
  stage.box([0.8, 0, 0], [4.6, 0.4, 1], PAINT.paper);
  stage.box([0.8, 0.4, 0], [0.4, 3.4, 1], PAINT.paper);
  stage.box([2.1, 1, 0], [2, 1.9, 2.9], PAINT.lilac);
  stage.box([1.96, 0.86, 2.9], [2.28, 2.18, 0.24], PAINT.cream);
  stage.door('left', [2.7, 2.9, 0], [0.8, 1.3], PAINT.lilac.top, LAMP);
  stage.flag([3.1, 1.9, 3.14], 1.3, FLAG_RED);
  stage.box([5, 0.4, 0], [0.4, 3.4, 1], PAINT.paper);
  stage.box([0.8, 3.8, 0], [1.6, 0.4, 1], PAINT.paper);
  stage.box([3.8, 3.8, 0], [1.6, 0.4, 1], PAINT.paper);
  house(6.4, 0.6, PAINT.rose);
  house(-0.6, 4.4, PAINT.sun);
  stage.person([3.3, 4.9, 0], 0.9, BLUE);
};

// A bell tower that rings for the houses around it: whoever pulls the rope, the bell is the same.
export const bellTower: Scene = (stage) => {
  stage.island([-1.2, -1], [8.4, 6.6], PAINT.rose, 2.4);
  stage.box([2, 0.6, 0], [2.2, 2.2, 3.1], PAINT.cream);
  stage.box([1.86, 0.46, 3.1], [2.48, 2.48, 0.2], PAINT.brick);
  stage.box([2.02, 0.62, 3.3], [0.2, 0.2, 1.7], PAINT.cream);
  stage.box([3.98, 0.62, 3.3], [0.2, 0.2, 1.7], PAINT.cream);
  stage.box([2.02, 2.58, 3.3], [0.2, 0.2, 1.7], PAINT.cream);
  stage.dome([3.1, 1.7, 3.45], 0.85, PAINT.sun);
  stage.box([3.98, 2.58, 3.3], [0.2, 0.2, 1.7], PAINT.cream);
  stage.box([1.86, 0.46, 5], [2.48, 2.48, 0.22], PAINT.brick);
  stage.door('left', [2.65, 2.8, 0], [0.9, 1.4], PAINT.night.top);
  stage.box([5.3, 1.1, 0], [1.1, 1.1, 0.9], PAINT.sky);
  stage.box([5.2, 1, 0.9], [1.3, 1.3, 0.18], PAINT.paper);
  stage.box([-0.6, 2.2, 0], [1.1, 1.1, 0.9], PAINT.mint);
  stage.box([-0.7, 2.1, 0.9], [1.3, 1.3, 0.18], PAINT.paper);
  stage.person([3.2, 4.2, 0], 0.9, BLUE);
};

// Two worlds that look the same, each on its own island, and one ground of plots that they share.
export const twoWorlds: Scene = (stage) => {
  const plots = [PAINT.rose, PAINT.paper, PAINT.sky, PAINT.sun, PAINT.paper, PAINT.mint];
  const world = (x: number, y: number, paint: Paint) => {
    stage.box([x, y, 2.5], [2.3, 2.1, 0.35], PAINT.mint);
    stage.box([x + 0.55, y + 0.35, 2.85], [1.2, 1.1, 0.9], paint);
    stage.box([x + 0.45, y + 0.25, 3.75], [1.4, 1.3, 0.18], PAINT.cream);
    stage.door('left', [x + 0.85, y + 1.45, 2.85], [0.5, 0.7], paint.top, LAMP);
  };
  plots.forEach((paint, index) => {
    stage.box([(index % 3) * 1.9, Math.floor(index / 3) * 1.9, 0], [1.7, 1.7, 0.3], paint);
  });
  stage.box([1, 0.9, 0.3], [0.16, 0.16, 2.2], PAINT.brick);
  world(-0.3, -0.5, PAINT.lilac);
  stage.box([4.6, 2.7, 0.3], [0.16, 0.16, 2.2], PAINT.brick);
  world(3.5, 1.6, PAINT.lilac);
  stage.person([1, 3.1, 0.3], 0.9, BLUE);
};

// An office with one window: whoever needs something asks for it there, by number, and nobody goes in.
export const serviceWindow: Scene = (stage) => {
  stage.island([-1, -0.8], [7.6, 6.4], PAINT.sun, 2.4);
  stage.box([0.4, 0, 0], [4.8, 2, 3.2], PAINT.sky);
  stage.box([0.2, -0.2, 3.2], [5.2, 2.4, 0.24], PAINT.paper);
  stage.box([1.2, 2, 1.1], [3.2, 0.06, 1.5], PAINT.night);
  stage.person([2.4, 2.06, 0.75], 0.75, GREEN);
  stage.box([1, 2, 0], [3.6, 0.7, 1.1], PAINT.cream);
  stage.box([0.9, 1.95, 1.1], [3.8, 0.85, 0.14], PAINT.brick);
  stage.sign('left', [1.8, 2, 2.85], '80', 0.5);
  stage.box([5, 3, 0], [0.16, 0.16, 1.1], PAINT.brick);
  stage.box([5, 4.8, 0], [0.16, 0.16, 1.1], PAINT.brick);
  stage.box([5.04, 3.1, 0.8], [0.08, 1.8, 0.12], PAINT.rose);
  stage.person([2.6, 4.1, 0], 0.9, BLUE);
  stage.person([0.6, 4.6, 0], 0.9, RED);
};

// A round in the square: a clock decides, and only one of them stands on the lit tile at a time.
export const roundOfTurns: Scene = (stage) => {
  stage.island([-1.4, -1.2], [8.6, 7.4], PAINT.mint, 2.4);
  stage.box([-0.6, -0.4, 0], [1.7, 1.7, 3.8], PAINT.cream);
  stage.box([-0.75, -0.55, 3.8], [2, 2, 0.24], PAINT.brick);
  stage.box([-0.35, 1.3, 2.3], [1.2, 0.06, 1.2], PAINT.paper);
  stage.box([0.2, 1.36, 2.85], [0.1, 0.04, 0.5], PAINT.night);
  stage.box([0.2, 1.36, 2.8], [0.45, 0.04, 0.1], PAINT.night);
  stage.box([2, 1.6, 0], [3.6, 3.6, 0.16], PAINT.paper);
  stage.box([4.15, 3.85, 0.16], [1.2, 1.2, 0.12], PAINT.sun);
  stage.person([3.7, 1.8, 0.16], 0.85, GREEN);
  stage.person([5.1, 2.9, 0.16], 0.85, PURPLE);
  stage.person([2.5, 3.5, 0.16], 0.85, RED);
  stage.box([3.45, 3, 0.16], [0.7, 0.7, 0.5], PAINT.brick);
  stage.person([4.75, 4.45, 0.28], 0.95, BLUE);
};

// A row of switches as tall as what they are worth: some are lit, and together they are a number.
export const switchboard: Scene = (stage) => {
  const lit = [true, false, true, true, false, true];
  stage.island([-1, -0.8], [8.8, 5.6], PAINT.sky, 2.4);
  lit.forEach((on, index) => {
    const height = 3.4 - index * 0.5;
    const x = index * 1.12;
    stage.box([x, 0.4, 0], [0.92, 1.4, height], on ? PAINT.sun : PAINT.paper);
    stage.box([x - 0.05, 0.35, height], [1.02, 1.5, 0.14], on ? PAINT.brick : PAINT.mist);
    stage.sign('left', [x + 0.46, 1.8, height - 0.55], on ? '1' : '0', 0.5);
  });
  stage.person([2.6, 3.3, 0], 0.95, BLUE);
};

// A workbench full of tools: each trick has its own shape, and all of them are within reach.
export const workbench: Scene = (stage) => {
  stage.island([-1, -0.8], [8.2, 6], PAINT.rose, 2.4);
  stage.box([0, 0, 0], [5.8, 0.3, 4], PAINT.paper);
  [PAINT.sun, PAINT.mint, PAINT.lilac, PAINT.sky].forEach((paint, index) => {
    const x = 0.45 + index * 1.35;
    stage.box([x, 0.3, 3.3], [0.9, 0.16, 0.22], PAINT.night);
    stage.box([x + 0.3, 0.3, 2 + (index % 2) * 0.3], [0.3, 0.2, 1.3 - (index % 2) * 0.3], paint);
  });
  stage.box([0.1, 1.1, 0], [0.3, 1.5, 1.3], PAINT.brick);
  stage.box([5.2, 1.1, 0], [0.3, 1.5, 1.3], PAINT.brick);
  stage.box([-0.1, 0.9, 1.3], [5.8, 1.9, 0.22], PAINT.cream);
  [true, false, true, true].forEach((on, index) => {
    stage.box([0.6 + index * 0.7, 1.5, 1.52], [0.55, 0.55, 0.4], on ? PAINT.sun : PAINT.mist);
  });
  stage.box([4, 1.4, 1.52], [0.8, 0.8, 0.75], PAINT.mint);
  stage.person([3, 4, 0], 0.95, GREEN);
};

// A theatre: the row and the seat are enough to find one lit place among all of them.
export const theatre: Scene = (stage) => {
  stage.island([-0.9, -0.8], [8, 7.2], PAINT.lilac, 2.4);
  stage.box([0.2, 0, 0], [5.8, 1.3, 0.7], PAINT.brick);
  stage.box([0.2, 0, 0.7], [0.5, 1.1, 2.8], PAINT.rose);
  stage.box([5.5, 0, 0.7], [0.5, 1.1, 2.8], PAINT.rose);
  stage.box([0.1, -0.1, 3.5], [6, 1.3, 0.4], PAINT.brick);
  stage.person([3.1, 0.7, 0.7], 0.95, YELLOW);
  [0, 1, 2].forEach((row) => {
    [0, 1, 2, 3, 4].forEach((seat) => {
      const lit = row === 1 && seat === 3;
      const paint = lit ? PAINT.sun : PAINT.sky;
      const x = 0.3 + seat * 1.2;
      const y = 2.3 + row * 1.35;
      stage.box([x, y, 0], [0.85, 0.7, 0.35], paint);
      stage.box([x, y + 0.7, 0], [0.85, 0.16, 0.85], paint);
    });
  });
};

// Four floors, each one smaller, and one lit door on each: the way down is one door at a time.
export const fourFloors: Scene = (stage) => {
  const floors = [PAINT.sky, PAINT.lilac, PAINT.rose, PAINT.sun];
  stage.island([-1, -0.8], [7.6, 7], PAINT.mint, 2.4);
  floors.forEach((paint, floor) => {
    const inset = floor * 0.45;
    const size = 4.8 - floor * 0.9;
    const z = floor * 1.45;
    stage.box([0.3 + inset, 0.1 + inset, z], [size, size, 1.3], paint);
    stage.box([0.2 + inset, inset, z + 1.3], [size + 0.2, size + 0.2, 0.15], PAINT.cream);
    const doors = 4 - floor;
    for (let door = 0; door < doors; door += 1) {
      const x = 0.6 + inset + (door * (size - 0.3)) / doors;
      const lit = door === (floor === 0 ? 2 : 0);
      stage.door('left', [x, 0.1 + inset + size, z], [0.5, 0.85], paint.top, lit ? LAMP : DARKNESS);
    }
  });
  stage.person([2.9, 5.7, 0], 0.95, RED);
};

const SUMMIT_STEPS = 5;

// The challenges: a stair of closed doors that nobody explains, with a flag at the top.
export const summit: Scene = (stage) => {
  stage.island([-0.9, -0.8], [8.8, 5.6], PAINT.leaf, 2.4);
  for (let step = 0; step < SUMMIT_STEPS; step += 1) {
    const x = step * 1.4;
    const height = (SUMMIT_STEPS - step) * 0.95;
    stage.box([x, 0, 0], [1.4, 2.4, height], step % 2 === 0 ? PAINT.paper : PAINT.cream);
    stage.box([x + 0.35, 2.4, 0], [0.7, 0.06, 0.8], PAINT.night);
    stage.box([x + 0.85, 2.46, 0.34], [0.12, 0.05, 0.14], PAINT.sun);
  }
  stage.flag([0.7, 1.1, SUMMIT_STEPS * 0.95], 1.6, FLAG_RED);
  stage.person([3.5, 1.2, 2.85], 0.95, YELLOW);
  stage.person([6.6, 3.7, 0], 0.95, BLUE);
};
