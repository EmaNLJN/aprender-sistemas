import { LAMP, PAINT, type Point, type Scene } from '../../../shared/ui/miniature';

const STEP_PAINTS = [PAINT.sky, PAINT.mint, PAINT.sun, PAINT.rose] as const;
const STEP_SIZE = 1.15;

// Up the left side, then along the back to the tower.
const STEPS: readonly Point[] = [
  ...Array.from({ length: 7 }, (_, index): Point => [0, 6.9 - index * STEP_SIZE]),
  ...Array.from({ length: 5 }, (_, index): Point => [STEP_SIZE + index * STEP_SIZE, 0]),
];
const PAINTING_ORDER = STEPS.map((_, index) => index).sort(
  (a, b) => STEPS[a][0] + STEPS[a][1] - (STEPS[b][0] + STEPS[b][1]),
);

export const STAIRCASE_STEPS = STEPS.length;

function stepHeight(index: number): number {
  return 0.5 + Math.min(index, 6) * 0.52 + Math.max(index - 6, 0) * 0.86;
}

const drawTower: Scene = (stage) => {
  stage.box([6.9, -0.15, 0], [1.9, 1.9, 9.8], PAINT.lilac);
  stage.box([6.8, -0.25, 9.8], [2.1, 2.1, 0.18], PAINT.lilac);
  stage.box([7.25, 0.2, 9.98], [1.2, 1.2, 0.9], PAINT.rose);
  stage.door('left', [7.55, 1.4, 9.98], [0.55, 0.72], PAINT.rose.top, LAMP);
  stage.dome([7.85, 0.8, 10.88], 0.6, PAINT.brick);
  stage.flag([7.85, 0.8, 11.45], 1.4, PAINT.sun.right);
  stage.door('left', [7.4, 1.75, 7.9], [0.9, 1.35], PAINT.lilac.top, LAMP);
  stage.box([7.3, 1.75, 7.72], [1.1, 0.6, 0.18], PAINT.lilac);
};

const drawGarden: Scene = (stage) => {
  stage.box([3.6, 3.7, 0], [2.2, 2.2, 0.3], PAINT.mint);
  stage.dome([4.7, 4.8, 0.35], 0.75, PAINT.leaf);
  stage.box([6.9, 5.6, 0], [0.8, 0.8, 0.6], PAINT.sun);
  stage.box([2.6, 6.6, 0], [0.7, 0.7, 0.5], PAINT.lilac);
};

// The position is the index of the next step: past the last one, the person is at the tower.
export function staircaseScene(position: number): Scene {
  return (stage) => {
    const climber = { coat: PAINT.brick };
    stage.island([-0.8, -0.8], [10.6, 9.2], PAINT.cream, 2.6);
    drawTower(stage);
    for (const index of PAINTING_ORDER) {
      const [x, y] = STEPS[index];
      const height = stepHeight(index);
      stage.box([x, y, 0], [STEP_SIZE, STEP_SIZE, height], STEP_PAINTS[Math.floor(index / 3)]);
      stage.sign('left', [x + 0.575, y + STEP_SIZE, height - 0.4], String(index + 1), 0.34);
      if (index === position) stage.person([x + 0.6, y + 0.6, height], 0.9, climber);
    }
    drawGarden(stage);
    if (position >= STAIRCASE_STEPS) stage.person([7.85, 2.05, 7.9], 0.9, climber);
  };
}
