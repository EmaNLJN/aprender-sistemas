import {
  DARKNESS,
  LAMP,
  PAINT,
  type Paint,
  type PaintName,
  type Point,
  type Scene,
  type Spot,
  type Stage,
} from '../../../shared/ui/miniature';

export interface WorldScene {
  scene: Scene;
  lockedScene: Scene;
  origin: Point;
  unit: number;
}

// A locked world is the same building, all in one grey paint.
interface Palette {
  paint: (name: PaintName) => Paint;
  darkness: string;
  lamp: string;
  locked: boolean;
}

type Draw = (stage: Stage, palette: Palette) => void;

const COLOR: Palette = {
  paint: (name) => PAINT[name],
  darkness: DARKNESS,
  lamp: LAMP,
  locked: false,
};
const GREY: Palette = {
  paint: () => PAINT.mist,
  darkness: PAINT.mist.right,
  lamp: PAINT.mist.top,
  locked: true,
};

const drawStation: Draw = (stage, { paint, darkness, lamp, locked }) => {
  stage.island([-0.6, -0.6], [6.4, 5.2], paint('cream'), 2);
  stage.box([0, 0, 0], [4.6, 2.5, 2.2], paint('rose'));
  stage.arch('left', [0.35, 2.5, 0], 3.9, 2.1, paint('rose').top);
  stage.arch('left', [0.6, 2.5, 0], 3.4, 1.85, locked ? paint('lilac').right : darkness);
  stage.box([-0.1, -0.1, 2.2], [4.8, 2.7, 0.18], paint('rose'));
  for (const column of [0, 1, 2])
    stage.box([0.5 + column * 1.35, 0.55, 2.38], [0.9, 1.2, 0.4], paint('sun'));
  stage.box([1.75, 3, 0], [0.42, 0.5, 0.35], paint('night'));
  stage.box([2.5, 3, 0], [0.42, 0.5, 0.35], paint('night'));
  stage.box([1.7, 2.95, 0.35], [1.3, 0.62, 1.05], paint('mint'));
  stage.box([1.85, 3, 1.4], [1, 0.52, 0.72], paint('sky'));
  if (!locked) {
    const eye: Paint = { top: lamp, left: lamp, right: lamp };
    stage.box([2.02, 3.52, 1.68], [0.22, 0.02, 0.2], eye);
    stage.box([2.46, 3.52, 1.68], [0.22, 0.02, 0.2], eye);
  }
  stage.flag([2.35, 3.25, 2.12], 0.7, locked ? paint('rose').right : PAINT.brick.left);
  stage.box([4.3, 3.3, 0], [0.8, 0.8, 0.8], paint('sun'));
  stage.box([4.45, 3.4, 0.8], [0.5, 0.5, 0.5], paint('lilac'));
};

const drawPort: Draw = (stage, { paint, darkness, lamp, locked }) => {
  stage.island([-0.6, -0.6], [6.4, 5.2], paint('water'), 1.4);
  stage.box([0, 0, 0], [3, 3, 0.7], paint('cream'));
  const floors = [
    { width: 1.9, name: 'rose' },
    { width: 1.7, name: 'cream' },
    { width: 1.5, name: 'rose' },
    { width: 1.3, name: 'cream' },
  ] as const;
  let z = 0.7;
  for (const { width, name } of floors) {
    const offset = 0.55 + (1.9 - width) / 2;
    stage.box([offset, offset, z], [width, width, 1.05], paint(name));
    z += 1.05;
  }
  stage.box([0.72, 0.72, z], [1.56, 1.56, 0.14], paint('lilac'));
  const lantern: Paint = locked ? paint('sun') : { top: lamp, left: lamp, right: PAINT.sun.right };
  stage.box([1.05, 1.05, z + 0.14], [0.9, 0.9, 0.75], lantern);
  stage.dome([1.5, 1.5, z + 0.89], 0.52, paint('brick'));
  stage.door('left', [1.15, 2.45, 0.7], [0.6, 0.85], paint('rose').top, darkness);
  stage.box([3.6, 1, 0], [1.7, 0.9, 0.35], paint('night'));
  stage.box([3.75, 1.1, 0.35], [0.55, 0.65, 0.5], paint('sun'));
  stage.box([4.5, 1.1, 0.35], [0.6, 0.65, 0.32], paint('brick'));
  stage.box([1, 3.7, 0], [1.7, 0.75, 0.3], paint('night'));
  stage.box([1.15, 3.8, 0.3], [0.5, 0.5, 0.42], paint('mint'));
  stage.box([1.8, 3.8, 0.3], [0.6, 0.5, 0.6], paint('sky'));
};

const BOOK_PAINTS = ['rose', 'sun', 'mint', 'sky', 'brick', 'cream'] as const;

function drawShelf(stage: Stage, { paint }: Palette, [x, y]: Point, seed: number): void {
  stage.box([x, y, 0], [4.4, 0.7, 3.7], paint('night'));
  let book = seed;
  for (const row of [0, 1, 2]) {
    const z = 0.25 + row * 1.15;
    let along = x + 0.2;
    while (along < x + 3.95) {
      const width = [0.2, 0.28, 0.24, 0.34, 0.2][book % 5];
      const height = [0.7, 0.85, 0.78, 0.9, 0.66][(book * 3) % 5];
      const front = y + 0.7;
      const spine: Spot[] = [
        [along, front, z],
        [along + width, front, z],
        [along + width, front, z + height],
        [along, front, z + height],
      ];
      stage.face(spine, paint(BOOK_PAINTS[(book * 7 + row) % 6]).left);
      along += width + 0.05;
      book += 1;
    }
  }
}

const drawArchive: Draw = (stage, palette) => {
  stage.island([-0.6, -0.6], [6.4, 5.2], palette.paint('lilac'), 2);
  drawShelf(stage, palette, [0, 0], 1);
  drawShelf(stage, palette, [0.7, 2.1], 4);
  if (!palette.locked) stage.person([4.9, 4, 0], 0.8, { coat: PAINT.leaf });
};

const drawCore: Draw = (stage, { paint, lamp, locked }) => {
  const pillar = (x: number, y: number) => stage.box([x, y, 0], [0.9, 0.9, 2.4], paint('sky'));
  stage.island([-0.6, -0.6], [6.4, 5.2], paint('night'), 2);
  pillar(0, 0);
  stage.box([1.5, 1, 0], [2.5, 2.3, 0.5], paint('lilac'));
  stage.box([1.8, 1.25, 0.5], [1.9, 1.8, 2.3], paint('brick'));
  const light = locked ? paint('brick').top : lamp;
  stage.box([2.05, 3.05, 1], [1.4, 0.02, 1.2], { top: light, left: light, right: light });
  stage.box([1.65, 1.1, 2.8], [2.2, 2.1, 0.2], paint('lilac'));
  stage.box([2.2, 1.6, 3], [1.1, 1.1, 0.7], paint('sun'));
  stage.flag([2.75, 2.15, 3.7], 1, locked ? paint('sun').right : PAINT.mint.left);
  pillar(4.1, 0);
  pillar(0, 3);
  pillar(4.1, 3);
};

function worldScene(draw: Draw, origin: Point, unit: number): WorldScene {
  return {
    scene: (stage) => draw(stage, COLOR),
    lockedScene: (stage) => draw(stage, GREY),
    origin,
    unit,
  };
}

const WORLD_SCENES: readonly WorldScene[] = [
  worldScene(drawStation, [285, 215], 40),
  worldScene(drawPort, [285, 255], 38),
  worldScene(drawArchive, [285, 225], 38),
  worldScene(drawCore, [285, 215], 40),
];

// One building for each world, in the order of the campaign.
export function worldSceneFor(worldIndex: number): WorldScene {
  return WORLD_SCENES[worldIndex % WORLD_SCENES.length];
}
