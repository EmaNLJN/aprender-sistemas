import {
  LAMP,
  PAINT,
  type Paint,
  type Scene,
  type Stage,
} from '../../../../../shared/ui/miniature';

export const NESTED_VIEW = { origin: [250, 200], unit: 44, viewBox: '-48 55 641 504' } as const;

interface NestedPicture {
  readonly page: number;
  readonly pages: number;
  // The frame of the guest, and the real one: nothing until each map says it.
  readonly frame: number | null;
  readonly real: number | null;
}

interface Terrace {
  readonly y: number;
  readonly height: number;
  readonly cells: number;
  readonly width: number;
  readonly paint: Paint;
}

const DEEP = 1.7;
const TILE = 0.16;

const centre = ({ width, cells }: Terrace, cell: number) => ((cell + 0.5) * width) / cells;

function terrace(stage: Stage, { y, height, cells, width, paint }: Terrace, lit: number | null) {
  stage.box([0, y, 0], [width, DEEP, height], paint);
  const tile = width / cells;
  for (let cell = 0; cell < cells; cell += 1) {
    const x = cell * tile;
    stage.box(
      [x + 0.1, y + 0.2, height],
      [tile - 0.2, DEEP - 0.4, TILE],
      cell === lit ? PAINT.sun : PAINT.paper,
    );
  }
}

// Written at the end: a beam may fall in front of a number.
function numbers(stage: Stage, terraces: readonly Terrace[]): void {
  terraces.forEach((level) => {
    for (let cell = 0; cell < level.cells; cell += 1)
      stage.sign(
        'left',
        [centre(level, cell), level.y + DEEP, level.height - 0.52],
        String(cell),
        0.42,
      );
  });
}

function beam(stage: Stage, from: Terrace, cell: number, to: Terrace, next: number): void {
  const start = centre(from, cell);
  const end = centre(to, next);
  stage.face(
    [
      [start - 0.25, from.y + DEEP / 2, from.height + TILE],
      [start + 0.25, from.y + DEEP / 2, from.height + TILE],
      [end + 0.25, to.y + DEEP / 2, to.height + TILE],
      [end - 0.25, to.y + DEEP / 2, to.height + TILE],
    ],
    LAMP,
    { opacity: 0.8 },
  );
}

// Three terraces: the pages, the frames that the guest believes in, and the real ones below.
export function nestedMaps({ page, pages, frame, real }: NestedPicture): Scene {
  const upper: Terrace = { y: 0, height: 3.1, cells: pages, width: 5.4, paint: PAINT.rose };
  const middle: Terrace = { y: 2.1, height: 1.8, cells: 3, width: 5.4, paint: PAINT.lilac };
  const lower: Terrace = { y: 4.2, height: 0.7, cells: 6, width: 7.2, paint: PAINT.sky };
  return (stage) => {
    stage.island([-0.7, -0.7], [8.8, 7.6], PAINT.cream, 2.4);
    terrace(stage, upper, page);
    terrace(stage, middle, frame);
    if (frame !== null) beam(stage, upper, page, middle, frame);
    terrace(stage, lower, real);
    if (frame !== null && real !== null) beam(stage, middle, frame, lower, real);
    numbers(stage, [upper, middle, lower]);
  };
}
