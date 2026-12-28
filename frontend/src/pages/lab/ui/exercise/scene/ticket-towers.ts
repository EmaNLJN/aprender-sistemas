import { PAINT, type Scene, type Spot, type Stage } from '../../../../../shared/ui/miniature';

export const TOWER_VIEW = { origin: [300, 250], unit: 62 } as const;

const SPACING = 2.05;
const HEIGHTS = [2.6, 3.3, 4.1, 2.9];
const PAINTS = [PAINT.rose, PAINT.lilac, PAINT.mint, PAINT.sun];
// How far above its roof each bubble floats, so it clears the ornament of the tower.
const BUBBLE_CLEARANCE = [1.15, 0.85, 2.9, 1.15];

const leftOf = (index: number) => 0.1 + index * SPACING;
const heightOf = (index: number) => HEIGHTS[index % HEIGHTS.length];
const doorOf = (index: number): Spot => [leftOf(index) + 0.5, 1.6, 0];
const paintOf = (index: number) => PAINTS[index % PAINTS.length];

export const standingSpot = (index: number): Spot => [leftOf(index) + 0.9, 2.7, 0];

export const bubbleSpot = (index: number): Spot => [
  leftOf(index) + 0.92,
  0.8,
  heightOf(index) + BUBBLE_CLEARANCE[index % BUBBLE_CLEARANCE.length],
];

export function drawDoor(stage: Stage, index: number, inside?: string): void {
  stage.door('left', doorOf(index), [0.85, 1.45], paintOf(index).top, inside);
}

function drawOrnament(stage: Stage, index: number): void {
  const x = leftOf(index);
  const roof = heightOf(index) + 0.16;
  const paint = paintOf(index);
  const kind = index % PAINTS.length;
  if (kind === 0) stage.dome([x + 0.92, 0.8, roof], 0.62, PAINT.brick);
  if (kind === 1) {
    for (const [dx, dy] of [
      [0, 0],
      [1.45, 0],
      [0, 1.2],
      [1.45, 1.2],
    ])
      stage.box([x + dx, dy, roof], [0.4, 0.4, 0.35], paint);
  }
  if (kind === 2) {
    stage.box([x + 0.42, 0.3, roof], [1, 1, 0.8], paint);
    stage.door('left', [x + 0.72, 1.3, roof], [0.4, 0.6], paint.top);
    stage.flag([x + 0.92, 0.8, roof + 0.8], 1.5, PAINT.brick.left);
  }
  if (kind === 3) stage.dome([x + 0.92, 0.8, roof], 0.62, PAINT.sky);
}

export function ticketTowers(numbers: readonly number[]): Scene {
  return (stage) => {
    stage.island([-1.1, -0.6], [numbers.length * SPACING + 2, 4], PAINT.cream, 3.2);
    numbers.forEach((number, index) => {
      const x = leftOf(index);
      const height = heightOf(index);
      stage.box([x, 0, 0], [1.85, 1.6, height], paintOf(index));
      stage.box([x - 0.08, -0.08, height], [2.01, 1.76, 0.16], paintOf(index));
      drawDoor(stage, index);
      stage.sign('left', [x + 0.925, 1.6, 1.85], String(number), 0.52);
      drawOrnament(stage, index);
    });
  };
}
