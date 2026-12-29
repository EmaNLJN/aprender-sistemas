import { PAINT, type Scene, type Stage } from '../../../../../shared/ui/miniature';
import { BLUE, GREEN } from '../looks';

export const BELL_VIEW = { origin: [255, 255], unit: 42, viewBox: '2 46 602 544' } as const;

interface RegistersPicture {
  readonly registers: readonly number[];
  readonly sheet: readonly number[] | null;
  readonly ringing: boolean;
}

interface LogPicture {
  readonly orders: readonly string[];
  readonly doing: number;
  readonly rings: number;
}

function tower(stage: Stage, ringing: boolean): void {
  stage.box([0, 0, 0], [2, 2, 2.6], PAINT.cream);
  stage.box([-0.14, -0.14, 2.6], [2.28, 2.28, 0.18], PAINT.brick);
  stage.box([0, 0, 2.78], [0.2, 0.2, 1.6], PAINT.cream);
  stage.box([1.8, 0, 2.78], [0.2, 0.2, 1.6], PAINT.cream);
  stage.box([0, 1.8, 2.78], [0.2, 0.2, 1.6], PAINT.cream);
  stage.dome([1, 1, 3.05], 0.72, ringing ? PAINT.sun : PAINT.mist);
  stage.box([1.8, 1.8, 2.78], [0.2, 0.2, 1.6], PAINT.cream);
  stage.box([-0.14, -0.14, 4.38], [2.28, 2.28, 0.2], PAINT.brick);
  stage.door('left', [0.55, 2, 0], [0.9, 1.4], PAINT.night.top);
}

// The four registers of the program, and a sheet where they may be written down.
export function savedRegisters({ registers, sheet, ringing }: RegistersPicture): Scene {
  return (stage) => {
    stage.island([-0.8, -0.8], [9.4, 6.8], PAINT.rose, 2.4);
    tower(stage, ringing);
    stage.box([3.4, 0.4, 0], [0.16, 0.16, 1], PAINT.brick);
    stage.box([7, 0.4, 0], [0.16, 0.16, 1], PAINT.brick);
    stage.box([3.2, 0.5, 0.8], [4.2, 0.12, 1.5], PAINT.paper);
    if (sheet) stage.sign('left', [5.3, 0.62, 1.32], sheet.join('  '), 0.62);
    registers.forEach((value, index) => {
      const x = 0.2 + index * 1.9;
      stage.box([x, 3, 0], [1.65, 1.1, 1.05], PAINT.sky);
      stage.box([x + 0.15, 4.1, 0.18], [1.35, 0.05, 0.7], PAINT.paper);
      stage.sign('left', [x + 0.82, 4.15, 0.34], String(value), 0.56);
    });
    stage.person([7.6, 2.4, 0], 0.95, BLUE);
  };
}

// The orders of a program in a row. The bell may ring at any time, and the order is finished.
export function bellLog({ orders, doing, rings }: LogPicture): Scene {
  return (stage) => {
    stage.island([-0.8, -0.8], [9.4, 6.8], PAINT.rose, 2.4);
    tower(stage, rings > 0);
    Array.from({ length: Math.min(rings, 4) }, (_, index) => index).forEach((ring) => {
      stage.box([3 + ring * 0.7, 1.1, 0], [0.5, 0.5, 0.5], PAINT.sun);
    });
    orders.forEach((order, index) => {
      const x = 0.1 + index * 2.6;
      const paint = index === doing ? PAINT.sun : index < doing ? PAINT.mint : PAINT.paper;
      stage.box([x, 3, 0], [2.35, 1.1, index === doing ? 1.05 : 0.8], paint);
      stage.sign('left', [x + 1.17, 4.1, 0.26], order, 0.52);
    });
    const at = Math.min(doing, orders.length - 1);
    stage.person([1.27 + at * 2.6, 3.6, doing < orders.length ? 1.05 : 0.8], 0.95, BLUE);
    if (rings > 0) stage.person([5.9, 1.4, 0], 0.9, GREEN);
  };
}
