import { PAINT, type Scene, type Stage } from '../../../../../shared/ui/miniature';
import { PEOPLE } from '../../exercise/scene/queues/hot-potato';
import { BLUE, GREEN, PURPLE, RED, YELLOW } from '../looks';

export const QUEUES_VIEW = { origin: [250, 200], unit: 44, viewBox: '-32 82 618 464' } as const;

const LOOKS = [RED, BLUE, GREEN, YELLOW, PURPLE] as const;
// The round, from the back to the front, so that each one covers the ones behind.
const RING = [
  { person: 0, at: [2.4, 0.6] },
  { person: 1, at: [5.4, 1] },
  { person: 4, at: [0.8, 3] },
  { person: 2, at: [6, 3.6] },
  { person: 3, at: [3, 4.8] },
] as const;

// Who is out leaves an empty place. The potato is in the hands of the first one of the line.
export function hotPotato(line: readonly number[]): Scene {
  return (stage) => {
    stage.island([-0.7, -0.7], [8.6, 7.2], PAINT.leaf, 2.4);
    RING.forEach(({ person, at: [x, y] }) => {
      const number = PEOPLE[person];
      const holds = line[0] === number;
      const plays = line.includes(number);
      const floor = holds ? PAINT.sun : plays ? PAINT.paper : PAINT.mist;
      stage.box([x - 0.75, y - 0.7, 0], [1.5, 1.4, 0.16], floor);
      stage.sign('left', [x + 0.45, y + 0.7, 0.2], String(number), 0.46);
      if (plays) stage.person([x - 0.1, y, 0.16], 1, LOOKS[person]);
      if (holds) stage.dome([x + 0.5, y + 0.3, 0.75], 0.26, PAINT.brick);
    });
  };
}

const FABRICS: Readonly<Record<string, (typeof PAINT)[keyof typeof PAINT]>> = {
  campera: PAINT.sky,
  bufanda: PAINT.brick,
  falda: PAINT.lilac,
  chaleco: PAINT.sun,
  poncho: PAINT.mint,
};

function basket(stage: Stage, x: number, name: string, clothes: readonly string[]): void {
  stage.box([x, 2.4, 0], [2.6, 1.8, 0.75], PAINT.cream);
  stage.sign('left', [x + 1.3, 4.2, 0.22], name, 0.46);
  clothes.forEach((piece, index) => {
    stage.box([x + 0.2, 2.6, 0.75 + index * 0.48], [2.2, 1.4, 0.48], FABRICS[piece]);
    stage.sign('left', [x + 1.3, 4, 0.86 + index * 0.48], piece, 0.36);
  });
}

// In each basket, the piece that can be taken is the one on top.
export function twoBaskets(
  arrivals: readonly string[],
  departures: readonly string[],
  washed: readonly string[],
): Scene {
  return (stage) => {
    stage.island([-0.7, -0.7], [8.6, 6.4], PAINT.sky, 2.4);
    stage.box([-0.1, 0.3, 0], [0.2, 0.2, 2.6], PAINT.brick);
    stage.box([7, 0.3, 0], [0.2, 0.2, 2.6], PAINT.brick);
    stage.box([0, 0.36, 2.4], [7.1, 0.06, 0.06], PAINT.night);
    washed.forEach((piece, index) => {
      stage.box([0.3 + index * 1.35, 0.38, 1.3], [1.15, 0.08, 1.1], FABRICS[piece]);
    });
    basket(stage, 0.4, 'entrada', arrivals);
    basket(stage, 4, 'salida', departures);
    stage.person([0.2, 5.1, 0], 0.95, GREEN);
  };
}
