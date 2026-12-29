import {
  DARKNESS,
  LAMP,
  PAINT,
  type Scene,
  type Spot,
  type Stage,
} from '../../../../../shared/ui/miniature';
import { BLUE } from '../looks';

export const BENCH_VIEW = { origin: [265, 170], unit: 46, viewBox: '32 95 612 415' } as const;

// Where the two switches stand, from the back to the front.
const SWITCH_ROWS = [0.2, 2.7] as const;
export const LAMP_SPOT: Spot = [7.05, 1.95, 2.3];

// The middle of each switch, to know where a finger may touch it.
export const switchSpot = (index: 0 | 1): Spot => [0.55, SWITCH_ROWS[index] + 0.55, 0.9];

function wire(stage: Stage, from: Spot, size: Spot, live: boolean): void {
  stage.box(from, size, live ? PAINT.sun : PAINT.mist);
}

function lever(stage: Stage, index: 0 | 1, on: boolean): void {
  const y = SWITCH_ROWS[index];
  stage.box([0, y, 0], [1.1, 1.1, 1.3], index === 0 ? PAINT.lilac : PAINT.rose);
  stage.sign('right', [1.1, y + 0.8, 0.86], index === 0 ? 'a' : 'b', 0.62);
  stage.box([0.3, y + 1.1, 0.2], [0.5, 0.04, 0.95], PAINT.night);
  stage.box([0.36, y + 1.14, on ? 0.72 : 0.26], [0.38, 0.24, 0.38], on ? PAINT.sun : PAINT.paper);
}

// Two switches, the piece and a lamp: the wires that carry current are lit.
export function gateBench([a, b]: readonly [boolean, boolean], lit: boolean): Scene {
  return (stage) => {
    stage.island([-0.8, -0.7], [9.4, 5.6], PAINT.sky, 2.4);
    lever(stage, 0, a);
    wire(stage, [1.1, 0.6, 0.45], [1.9, 0.3, 0.3], a);
    stage.box([3, 0.1, 0], [2.5, 3.7, 1.9], PAINT.cream);
    stage.box([2.86, -0.04, 1.9], [2.78, 3.98, 0.24], PAINT.brick);
    stage.door('left', [3.75, 3.8, 0], [0.95, 1.25], PAINT.night.top, lit ? LAMP : DARKNESS);
    stage.sign('right', [5.5, 3.1, 0.95], 'NAND', 0.62);
    wire(stage, [5.5, 1.8, 0.45], [1.1, 0.3, 0.3], lit);
    stage.box([6.6, 1.5, 0], [0.9, 0.9, 0.35], PAINT.mint);
    stage.box([6.95, 1.85, 0.35], [0.2, 0.2, 1.4], PAINT.night);
    stage.box([6.72, 1.62, 1.75], [0.66, 0.66, 0.16], PAINT.night);
    stage.dome(LAMP_SPOT, 0.52, lit ? PAINT.sun : PAINT.mist);
    lever(stage, 1, b);
    wire(stage, [1.1, 3.1, 0.45], [1.9, 0.3, 0.3], b);
    stage.person([6.3, 3.9, 0], 0.95, BLUE);
  };
}
