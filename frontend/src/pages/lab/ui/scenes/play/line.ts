import {
  PAINT,
  type Paint,
  type Scene,
  type Spot,
  type Stage,
} from '../../../../../shared/ui/miniature';
import { GREEN } from '../looks';

export const LINE_VIEW = { origin: [250, 200], unit: 44, viewBox: '36 49 603 488' } as const;

type Places = readonly (string | null)[];

const PAINTS = [PAINT.rose, PAINT.sky, PAINT.sun, PAINT.mint, PAINT.lilac] as const;
const PLACE = 0.7;

const paintOf = (letter: string): Paint =>
  PAINTS[(letter.charCodeAt(0) - 'A'.charCodeAt(0)) % PAINTS.length];

function numbers(stage: Stage, places: Places, [, y, z]: Spot): void {
  places.forEach((_, index) => {
    stage.sign('left', [(index + 0.5) * PLACE, y, z], String(index), 0.36);
  });
}

// A line with twelve pegs. Each thing that hangs needs its pegs to be one next to the other.
export function clothesLine(places: Places): Scene {
  const length = places.length * PLACE;
  return (stage) => {
    stage.island([-0.7, -0.7], [length + 1.6, 5.4], PAINT.sky, 2.4);
    stage.box([-0.3, 0.6, 0], [0.24, 0.24, 3.4], PAINT.brick);
    stage.box([length + 0.1, 0.6, 0], [0.24, 0.24, 3.4], PAINT.brick);
    stage.box([-0.1, 0.68, 3.1], [length + 0.3, 0.08, 0.08], PAINT.night);
    [...new Set(places)].forEach((letter) => {
      if (letter === null) return;
      const start = places.indexOf(letter) * PLACE;
      const width = places.filter((place) => place === letter).length * PLACE;
      stage.box([start, 0.72, 1.25], [width - 0.08, 0.1, 1.85], paintOf(letter));
      stage.sign('left', [start + width / 2 - 0.04, 0.84, 1.85], letter, 0.62);
    });
    places.forEach((letter, index) => {
      const x = index * PLACE;
      stage.box([x + 0.24, 0.66, 3.02], [0.18, 0.2, 0.36], letter ? PAINT.night : PAINT.paper);
      stage.box([x + 0.03, 1.9, 0], [PLACE - 0.06, 0.8, 0.14], letter ? PAINT.mist : PAINT.leaf);
    });
    numbers(stage, places, [0, 3.12, 0]);
    stage.person([0.7, 4.3, 0], 0.95, GREEN);
  };
}

// Twelve seats of a bus. The people who travel together have the same coat.
export function rowOfSeats(places: Places): Scene {
  const length = places.length * PLACE;
  return (stage) => {
    stage.island([-0.7, -0.7], [length + 1.6, 5.4], PAINT.lilac, 2.4);
    stage.box([-0.2, 0, 0], [length + 0.4, 0.3, 3.1], PAINT.cream);
    for (let pane = 0; pane < 4; pane += 1)
      stage.box([0.15 + pane * 2.1, 0.3, 1.7], [1.8, 0.05, 1], PAINT.sky);
    stage.box([-0.2, 0.3, 0], [length + 0.4, 2.6, 0.16], PAINT.mist);
    places.forEach((letter, index) => {
      const x = index * PLACE;
      const paint = letter === null ? PAINT.leaf : PAINT.night;
      stage.box([x + 0.04, 0.7, 0.16], [PLACE - 0.08, 0.2, 1.3], paint);
      stage.box([x + 0.04, 0.9, 0.16], [PLACE - 0.08, 0.7, 0.55], paint);
      if (letter === null) return;
      stage.person([x + PLACE / 2, 1.35, 0.6], 0.72, { coat: paintOf(letter) });
      stage.sign('left', [x + PLACE / 2, 1.6, 0.26], letter, 0.42, 'var(--color-white)');
    });
    numbers(stage, places, [0, 2.6, 0.16]);
    stage.person([0.7, 4.3, 0], 0.95, GREEN);
  };
}
