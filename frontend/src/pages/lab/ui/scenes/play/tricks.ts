import { PAINT, type Scene } from '../../../../../shared/ui/miniature';
import { WEIGHTS, isLit } from '../../exercise/scene/cables';
import { GREEN } from '../looks';
import { lamp } from './lamp';

export const ROWS_VIEW = { origin: [250, 200], unit: 44, viewBox: '-2 91 618 455' } as const;

// Two rows of lamps, one above the other, so that each wire can be compared with its pair.
export function cableRows(upper: number, lower: number): Scene {
  return (stage) => {
    stage.island([-0.7, -0.7], [9.4, 6.4], PAINT.sky, 2.4);
    stage.box([-0.2, 0.3, 0], [8.4, 1.3, 1.9], PAINT.brick);
    WEIGHTS.forEach((weight, index) => {
      lamp(stage, [index * 1.02, 0.6, 1.9], weight, isLit(upper, weight), PAINT.paper);
    });
    stage.box([-0.2, 2.9, 0], [8.4, 1.3, 0.3], PAINT.lilac);
    WEIGHTS.forEach((weight, index) => {
      lamp(stage, [index * 1.02, 3.2, 0.3], weight, isLit(lower, weight), PAINT.cream);
    });
    stage.person([7.7, 2.2, 0], 0.95, GREEN);
  };
}
