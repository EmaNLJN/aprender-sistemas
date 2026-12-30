import { PAINT, type Scene } from '../../../../../shared/ui/miniature';
import type { Block } from '../../exercise/scene/blocks/block-chain';
import { DOORS } from '../../exercise/scene/blocks/sixteen-doors';
import { RED, YELLOW } from '../looks';

export const BLOCKS_VIEW = { origin: [250, 200], unit: 44, viewBox: '59 115 565 400' } as const;
export const DOORS_VIEW = { origin: [250, 200], unit: 44, viewBox: '-9 27 645 535' } as const;

const BLOCK = 2.15;

// The link before a block breaks when it does not keep the fingerprint of the one before.
export function chainOfBlocks(blocks: readonly Block[], good: number): Scene {
  return (stage) => {
    stage.island([-0.7, -0.7], [9.6, 4.8], PAINT.sky, 2.4);
    blocks.forEach(({ kept, datum }, place) => {
      const x = place * BLOCK;
      const paint = place < good ? PAINT.mint : place === good ? PAINT.brick : PAINT.mist;
      if (place > 0 && place !== good) stage.box([x - 0.5, 1.2, 0.8], [0.6, 0.2, 0.2], PAINT.night);
      stage.box([x, 0.5, 0], [1.75, 1.6, 2], paint);
      stage.sign('left', [x + 0.3, 2.1, 1.55], String(place), 0.4);
      stage.box([x + 0.15, 2.1, 0.85], [1.45, 0.05, 0.6], PAINT.paper);
      stage.sign('left', [x + 0.87, 2.15, 0.97], String(kept), 0.5);
      stage.box([x + 0.15, 2.1, 0.15], [1.45, 0.05, 0.6], PAINT.sun);
      stage.sign('left', [x + 0.87, 2.15, 0.27], String(datum), 0.5);
    });
    stage.person([0.6, 3.5, 0], 0.95, YELLOW);
  };
}

const DOOR = 0.52;

// The first floor is the highest one, and each one below has another sixteen doors.
export function sixteenDoors(doors: readonly number[], divisions: number): Scene {
  return (stage) => {
    stage.island([-0.7, -0.7], [DOORS * DOOR + 1.6, 6.6], PAINT.lilac, 2.4);
    doors.forEach((door, floor) => {
      const y = floor * 1.7;
      const roof = (doors.length - floor) * 1.25;
      const found = floor >= doors.length - divisions;
      stage.box([0, y, 0], [DOORS * DOOR + 0.1, 1.7, roof], found ? PAINT.sky : PAINT.mist);
      for (let index = 0; index < DOORS; index += 1) {
        const open = found && index === door;
        const x = index * DOOR + 0.08;
        const paint = open ? PAINT.sun : PAINT.night;
        stage.box([x, y + 1.7, roof - 1.15], [DOOR - 0.12, 0.05, 0.75], paint);
        if (open) stage.sign('left', [x + 0.2, y + 1.75, roof - 0.9], String(door), 0.36);
      }
      stage.sign('left', [0.4, y + 1.7, roof - 0.3], String(floor + 1), 0.3);
    });
    stage.person([DOORS * DOOR + 0.4, 4.4, 0], 0.95, RED);
  };
}
