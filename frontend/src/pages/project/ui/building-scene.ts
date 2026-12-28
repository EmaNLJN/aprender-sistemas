import { DARKNESS, LAMP, PAINT, type Scene, type Stage } from '../../../shared/ui/miniature';
import { FLOOR_PAINTS } from './floor-paints';

const WIDTH = 3.6;
const HEIGHT = 1.45;
const SLAB = 0.14;
const PLAN = { top: 'var(--color-white)', outline: 'var(--color-ink)', opacity: 0.45 };

function finishedFloor(stage: Stage, level: number): void {
  const paint = PAINT[FLOOR_PAINTS[level]!];
  const z = level * HEIGHT;
  stage.box([0, 0, z], [WIDTH, WIDTH, HEIGHT - SLAB], paint);
  stage.box([-0.08, -0.08, z + HEIGHT - SLAB], [WIDTH + 0.16, WIDTH + 0.16, SLAB], paint);
  stage.door('left', [1.45, WIDTH, z], [0.7, 1], paint.top, level === 0 ? LAMP : DARKNESS);
  stage.arch('right', [WIDTH, 2.2, z + 0.35], 0.6, 0.65, DARKNESS);
}

function plannedFloor(stage: Stage, level: number): void {
  const floor = level * HEIGHT;
  const roof = floor + HEIGHT;
  const look = { outline: PLAN.outline, opacity: PLAN.opacity };
  stage.face(
    [
      [0, WIDTH, floor],
      [WIDTH, WIDTH, floor],
      [WIDTH, WIDTH, roof],
      [0, WIDTH, roof],
    ],
    PLAN.top,
    look,
  );
  stage.face(
    [
      [WIDTH, 0, floor],
      [WIDTH, WIDTH, floor],
      [WIDTH, WIDTH, roof],
      [WIDTH, 0, roof],
    ],
    PLAN.top,
    look,
  );
  stage.face(
    [
      [0, 0, roof],
      [WIDTH, 0, roof],
      [WIDTH, WIDTH, roof],
      [0, WIDTH, roof],
    ],
    PLAN.top,
    look,
  );
}

function buildingScene(finished: number): Scene {
  return (stage) => {
    stage.island([-0.9, -0.9], [5.4, 5.4], PAINT.cream, 2.2);
    FLOOR_PAINTS.forEach((_, level) => {
      if (level < finished) finishedFloor(stage, level);
      else plannedFloor(stage, level);
    });
    stage.box([4, 3.3, 0], [0.5, 0.5, 0.4], PAINT.sun);
    stage.box([3.9, 2.6, 0], [0.55, 0.5, 0.7], PAINT.brick);
    stage.person([2.6, 4.1, 0], 0.85, {
      coat: { ...PAINT.sun, left: PAINT.sun.right },
      bag: PAINT.cream.left,
    });
  };
}

// One scene for each number of finished floors, so the drawing is rebuilt only when it changes.
export const BUILDING_SCENES: readonly Scene[] = Array.from(
  { length: FLOOR_PAINTS.length + 1 },
  (_, finished) => buildingScene(finished),
);
