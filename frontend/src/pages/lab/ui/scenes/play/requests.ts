import { PAINT, type Scene } from '../../../../../shared/ui/miniature';
import { BLUE, GREEN } from '../looks';

export const COUNTER_VIEW = { origin: [265, 215], unit: 44, viewBox: '8 48 606 508' } as const;

interface CounterPicture {
  readonly ticks: number;
  // The number that the program left, and what it was told.
  readonly asked: number | null;
  readonly answer: string | null;
}

// The counter of the kernel: a number goes in, the bell rings, and an answer comes out.
export function kernelCounter({ ticks, asked, answer }: CounterPicture): Scene {
  return (stage) => {
    stage.island([-0.7, -0.7], [9, 6.6], PAINT.sun, 2.4);
    stage.box([0.4, 0, 0], [6.4, 2, 3.3], PAINT.sky);
    stage.box([0.2, -0.2, 3.3], [6.8, 2.4, 0.24], PAINT.paper);
    stage.box([1, 2, 1.2], [3.2, 0.06, 1.7], PAINT.night);
    stage.person([2.5, 2.08, 0.85], 0.85, GREEN);
    stage.box([4.7, 2, 1.5], [1.7, 0.08, 1.1], PAINT.paper);
    stage.sign('left', [5.55, 2.08, 1.95], String(ticks), 0.62);
    stage.sign('left', [5.55, 2.08, 1.62], 'tics', 0.34);
    stage.box([0.7, 2, 0], [6, 0.9, 1.1], PAINT.cream);
    stage.box([0.6, 1.95, 1.1], [6.2, 1.05, 0.14], PAINT.brick);
    if (asked !== null) {
      stage.box([1.1, 2.9, 0.15], [1.7, 0.06, 0.8], PAINT.lilac);
      stage.sign('left', [1.95, 2.96, 0.36], String(asked), 0.6);
    }
    if (answer !== null) {
      stage.box([3.2, 2.9, 0.15], [3.2, 0.06, 0.8], PAINT.sun);
      stage.sign('left', [4.8, 2.96, 0.36], answer, 0.54);
    }
    stage.person(asked === null ? [2.6, 5, 0] : [0.1, 4, 0], 1, BLUE);
  };
}
