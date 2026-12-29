import {
  LAMP,
  PAINT,
  type PersonLook,
  type Scene,
  type Spot,
} from '../../../../../shared/ui/miniature';
import type { ProgramState } from '../../exercise/scene/turns/turns-round';
import { BLUE, GREEN, PURPLE, RED } from '../looks';

export const ROUND_VIEW = { origin: [275, 225], unit: 42, viewBox: '0 36 616 528' } as const;

interface Seat {
  readonly spot: Spot;
  readonly look: PersonLook;
}

const FLOOR = { listo: PAINT.mint, corriendo: PAINT.sun, esperando: PAINT.mist } as const;

// From the back to the front, so that each one covers the ones behind.
const SEATS: Readonly<Record<number, Seat>> = {
  0: { spot: [4.6, 0.6, 0], look: RED },
  1: { spot: [6.7, 2.9, 0], look: GREEN },
  3: { spot: [1.2, 3.4, 0], look: PURPLE },
  2: { spot: [4.3, 5.2, 0], look: BLUE },
};
const BACK_TO_FRONT = [0, 1, 3, 2] as const;

// Four programs around a single processor: the lit one has it, and the grey ones wait for a key.
export function turnsRound(programs: readonly ProgramState[]): Scene {
  const awake = programs.includes('corriendo');
  return (stage) => {
    stage.island([-0.9, -0.9], [9.2, 7.4], PAINT.rose, 2.4);
    stage.box([-0.5, -0.5, 0], [1.6, 1.6, 3.4], PAINT.cream);
    stage.box([-0.65, -0.65, 3.4], [1.9, 1.9, 0.22], PAINT.brick);
    stage.box([-0.25, 1.1, 2], [1.1, 0.06, 1.1], PAINT.paper);
    stage.box([0.26, 1.16, 2.5], [0.09, 0.04, 0.46], PAINT.night);
    stage.box([0.26, 1.16, 2.46], [0.4, 0.04, 0.09], PAINT.night);
    BACK_TO_FRONT.forEach((index) => {
      const { spot, look } = SEATS[index];
      const [x, y] = spot;
      const state = programs[index];
      if (index === 3) {
        stage.box([3.4, 2.6, 0], [1.5, 1.4, 1], PAINT.night);
        stage.box(
          [3.55, 4, 0.25],
          [1.2, 0.04, 0.5],
          awake ? { ...PAINT.sun, left: LAMP } : PAINT.mist,
        );
        stage.dome([4.15, 3.3, 1], 0.4, awake ? PAINT.sun : PAINT.mist);
      }
      stage.box([x - 0.8, y - 0.7, 0], [1.6, 1.4, 0.16], FLOOR[state]);
      stage.person([x, y, 0.16], state === 'corriendo' ? 1.1 : 0.95, look);
      stage.sign('left', [x + 0.52, y + 0.7, 0.2], String(index), 0.46);
    });
  };
}
