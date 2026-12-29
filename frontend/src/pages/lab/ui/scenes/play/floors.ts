import { PAINT, type Scene } from '../../../../../shared/ui/miniature';
import { BLUE } from '../looks';

export const FLOORS_VIEW = { origin: [250, 200], unit: 44, viewBox: '-32 19 610 523' } as const;

interface ChosenRow {
  readonly cell: number;
  readonly text: string;
}

const CELLS = [0, 1, 2, 3] as const;
const STEP = 1.75;
const RISE = 1.15;

// A table of four rows on each floor. What was read stays lit, and the last one read has company.
export function floorWalk(chosen: readonly ChosenRow[], floors: number): Scene {
  return (stage) => {
    stage.island([-0.7, -0.7], [8.4, 7.2], PAINT.cream, 2.4);
    for (let floor = 0; floor < floors; floor += 1) {
      const y = floor * STEP;
      const roof = (floors - floor) * RISE - 0.5;
      const row = chosen[floor];
      stage.box([0, y, 0], [6.6, STEP, roof], row ? PAINT.sky : PAINT.mist);
      CELLS.forEach((cell) => {
        const lit = row?.cell === cell;
        const cut = lit && row.text === '0';
        const paint = lit ? (cut ? PAINT.brick : PAINT.sun) : PAINT.paper;
        stage.box([0.25 + cell * 1.55, y + 0.55, roof], [1.35, 0.95, 0.5], paint);
        const text = lit ? row.text : '';
        stage.sign('left', [0.92 + cell * 1.55, y + 1.5, roof + 0.13], text, 0.42);
      });
      if (row && floor === chosen.length - 1)
        stage.person([0.92 + row.cell * 1.55, y + 1, roof + 0.5], 0.8, BLUE);
    }
    if (chosen.length === 0) stage.person([7, 1.2, 0], 0.95, BLUE);
  };
}
