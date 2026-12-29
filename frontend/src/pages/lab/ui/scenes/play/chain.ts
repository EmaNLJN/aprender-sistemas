import { PAINT, type Scene, type Stage } from '../../../../../shared/ui/miniature';
import { SONGS } from '../../exercise/scene/chain/tortoise-race';
import { BLUE } from '../looks';

export const CHAIN_VIEW = { origin: [250, 200], unit: 44, viewBox: '-13 137 641 416' } as const;

const WAGONS = [PAINT.rose, PAINT.sun, PAINT.mint, PAINT.lilac] as const;
const WAGON = 2;

function track(stage: Stage, y: number, length: number): void {
  stage.box([-0.2, y, 0], [length, 1.5, 0.12], PAINT.mist);
  stage.box([-0.2, y + 0.25, 0.12], [length, 0.12, 0.06], PAINT.night);
  stage.box([-0.2, y + 1.1, 0.12], [length, 0.12, 0.06], PAINT.night);
}

function wagons(stage: Stage, chain: readonly number[], y: number): void {
  chain.forEach((value, index) => {
    const x = index * WAGON;
    if (index > 0) stage.box([x - 0.35, y + 0.65, 0.4], [0.4, 0.16, 0.14], PAINT.night);
    stage.box([x, y + 0.2, 0.25], [1.65, 1.1, 1.2], WAGONS[value % WAGONS.length]);
    stage.box([x + 0.35, y + 1.3, 0.45], [0.95, 0.05, 0.8], PAINT.paper);
    stage.sign('left', [x + 0.82, y + 1.35, 0.6], String(value), 0.7);
  });
}

// Two tracks. The wagon at the front of the back one goes to the front of the other.
export function turnAround(origin: readonly number[], target: readonly number[]): Scene {
  return (stage) => {
    stage.island([-0.8, -0.7], [9.6, 6.6], PAINT.cream, 2.4);
    track(stage, 0.2, 8.2);
    wagons(stage, origin, 0.2);
    track(stage, 3, 8.2);
    wagons(stage, target, 3);
    stage.person([0.4, 5.1, 0], 0.95, BLUE);
  };
}

interface RacePicture {
  readonly back: number | null;
  readonly tortoise: number;
  readonly hare: number | null;
}

const STEP = 1.35;

function tortoiseAt(stage: Stage, x: number): void {
  stage.box([x + 0.75, 1.55, 0.5], [0.24, 0.3, 0.26], PAINT.mint);
  stage.dome([x + 0.48, 1.7, 0.6], 0.36, PAINT.leaf);
}

function hareAt(stage: Stage, x: number, y: number, z: number): void {
  stage.box([x + 0.25, y, z], [0.65, 0.4, 0.42], PAINT.paper);
  stage.box([x + 0.65, y, z + 0.42], [0.4, 0.4, 0.36], PAINT.paper);
  stage.box([x + 0.7, y + 0.05, z + 0.78], [0.1, 0.1, 0.42], PAINT.rose);
  stage.box([x + 0.88, y + 0.05, z + 0.78], [0.1, 0.1, 0.42], PAINT.rose);
}

// Six stones in a row. A lane in front takes the last one back to another, or nowhere.
export function tortoiseRace({ back, tortoise, hare }: RacePicture): Scene {
  const xOf = (song: number) => (song - 1) * STEP;
  const last = xOf(SONGS.length);
  return (stage) => {
    stage.island([-0.8, -0.7], [9.8, 6.2], PAINT.leaf, 2.4);
    if (back !== null) {
      const start = xOf(back) + 0.35;
      stage.box([start, 3.6, 0], [last + 0.85 - start, 0.5, 0.06], PAINT.sun);
      stage.box([start, 2.6, 0], [0.5, 1, 0.06], PAINT.sun);
      stage.box([last + 0.35, 2.6, 0], [0.5, 1, 0.06], PAINT.sun);
    }
    SONGS.forEach((song) => {
      const x = xOf(song);
      const here = song === tortoise || song === hare;
      stage.box([x, 1, 0], [1.2, 1.6, 0.45], here ? PAINT.sun : PAINT.paper);
      stage.sign('left', [x + 0.6, 2.6, 0.08], String(song), 0.42);
      if (song === hare) hareAt(stage, x, 1.1, 0.45);
      if (song === tortoise) tortoiseAt(stage, x);
    });
    stage.box([last + 1.45, 1, 0], [0.12, 0.12, 1.6], PAINT.night);
    stage.box([last + 1.45, 1, 1.2], [0.12, 0.8, 0.5], back === null ? PAINT.brick : PAINT.mist);
    if (hare === null) hareAt(stage, last + 0.6, 3.3, 0);
  };
}
