import { LAMP, PAINT, type Scene } from '../../../../../shared/ui/miniature';
import { LAST_ADDRESS } from '../../exercise/scene/street/street-walk';
import { RED } from '../looks';

export const STREET_VIEW = { origin: [250, 200], unit: 44, viewBox: '6 95 618 451' } as const;

const BLOCK = 2.9;
const FRONTS = [PAINT.rose, PAINT.mint, PAINT.lilac] as const;

// Three blocks of a street. The person is always in the middle one, as far as the place says.
export function streetWalk(address: number, size: number): Scene {
  const page = Math.floor(address / size);
  const lastPage = Math.floor(LAST_ADDRESS / size);
  const walked = (address % size) / (size - 1);
  return (stage) => {
    stage.island([-0.7, -0.7], [9.6, 6.2], PAINT.mint, 2.4);
    stage.box([-0.4, 2.4, 0], [9, 2.4, 0.08], PAINT.mist);
    [page - 1, page, page + 1].forEach((block, index) => {
      if (block < 0 || block > lastPage) return;
      const x = index * BLOCK;
      const here = block === page;
      stage.box([x, 0, 0], [2.5, 1.9, here ? 2.6 : 1.9], FRONTS[block % FRONTS.length]);
      stage.box([x - 0.1, -0.1, here ? 2.6 : 1.9], [2.7, 2.1, 0.2], here ? PAINT.sun : PAINT.cream);
      stage.box([x + 0.25, 1.9, 0.75], [2, 0.06, 0.8], PAINT.paper);
      stage.sign('left', [x + 1.25, 1.96, 0.95], String(block), 0.62);
      if (here) stage.box([x + 0.9, 1.9, 1.85], [0.7, 0.06, 0.5], { ...PAINT.sun, left: LAMP });
    });
    [0, 1, 2, 3].forEach((corner) => {
      stage.box([corner * BLOCK - 0.28, 2.4, 0.08], [0.14, 2.4, 0.03], PAINT.sun);
    });
    stage.person([BLOCK + 0.1 + walked * 2.3, 3.7, 0.08], 1, RED);
  };
}
