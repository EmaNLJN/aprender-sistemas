import { PAINT, type Spot } from '../../../../../shared/ui/miniature';
import { listTower } from '../../scenes/structures';

export const TOWER_VIEW = { origin: [300, 250], unit: 62 } as const;
export const WALKER_COAT = PAINT.brick;

// How far above its roof each bubble floats, so it clears the ornament of the tower.
const BUBBLE_CLEARANCE = [1.15, 0.85, 2.9, 1.15];

export const standingSpot = (index: number): Spot => [listTower(index).x + 0.9, 2.7, 0];

export const bubbleSpot = (index: number): Spot => {
  const { x, height } = listTower(index);
  return [x + 0.92, 0.8, height + BUBBLE_CLEARANCE[index % BUBBLE_CLEARANCE.length]];
};
