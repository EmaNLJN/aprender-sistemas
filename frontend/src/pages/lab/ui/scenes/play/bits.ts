import { PAINT, type Scene } from '../../../../../shared/ui/miniature';
import { WEIGHTS, isLit } from '../../exercise/scene/cables';
import { BLUE } from '../looks';
import { lamp } from './lamp';

export const BOARD_VIEW = { origin: [250, 200], unit: 44, viewBox: '6 58 610 484' } as const;

// Eight lamps on a balcony, and the number that they make on the sign of the house behind.
export function bitBoard(number: number): Scene {
  return (stage) => {
    stage.island([-0.7, -0.7], [9.4, 6.2], PAINT.lilac, 2.4);
    stage.box([1.2, 0, 0], [5.4, 1.6, 3.2], PAINT.sky);
    stage.box([1, -0.2, 3.2], [5.8, 2, 0.24], PAINT.brick);
    stage.box([2.3, 1.6, 0.9], [3.2, 0.08, 1.7], PAINT.paper);
    stage.sign('left', [3.9, 1.68, 1.25], String(number), 1.2);
    stage.box([-0.2, 2.7, 0], [8.4, 1.2, 0.3], PAINT.cream);
    WEIGHTS.forEach((weight, index) => {
      lamp(stage, [index * 1.02, 2.9, 0.3], weight, isLit(number, weight), PAINT.paper);
    });
    stage.person([7.4, 1.8, 0], 0.95, BLUE);
  };
}
