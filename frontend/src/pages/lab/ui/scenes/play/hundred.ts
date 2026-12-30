import { PAINT, type Scene } from '../../../../../shared/ui/miniature';

export const HUNDRED_VIEW = { origin: [250, 200], unit: 44, viewBox: '-78 157 656 411' } as const;

interface HundredPicture {
  readonly from: number;
  readonly to: number;
  readonly said: number | null;
}

const SIDE = 10;
const TILE = 0.7;

// A tile for each number, ten in a row. The ones that may still be the secret stand up.
export function hundredNumbers({ from, to, said }: HundredPicture): Scene {
  return (stage) => {
    stage.island([-0.7, -0.7], [8.4, 8.4], PAINT.lilac, 2.4);
    for (let number = 1; number <= SIDE * SIDE; number += 1) {
      const [x, y] = [((number - 1) % SIDE) * TILE, Math.floor((number - 1) / SIDE) * TILE];
      const possible = number >= from && number <= to;
      const isSaid = number === said;
      const paint = isSaid ? PAINT.brick : possible ? PAINT.sun : PAINT.mist;
      const height = isSaid ? 0.8 : possible ? 0.32 : 0.05;
      stage.box([x, y, 0], [TILE - 0.08, TILE - 0.08, height], paint);
      if (isSaid) stage.sign('left', [x + 0.31, y + TILE - 0.08, 0.3], String(number), 0.4);
    }
  };
}
