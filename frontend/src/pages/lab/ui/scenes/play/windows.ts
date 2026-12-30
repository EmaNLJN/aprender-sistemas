import { PAINT, type Scene } from '../../../../../shared/ui/miniature';
import { YELLOW } from '../looks';

export const DESK_VIEW = { origin: [250, 200], unit: 44, viewBox: '-55 89 565 426' } as const;

const PAINTS = [PAINT.rose, PAINT.sky, PAINT.sun, PAINT.mint, PAINT.lilac] as const;
const GAP = 1.15;

// Windows of a screen, standing one behind the other. The first one is at the front.
export function deskOfWindows(order: readonly number[]): Scene {
  const back = order.length - 1;
  return (stage) => {
    stage.island([-0.7, -0.7], [6.6, 7.8], PAINT.sky, 2.4);
    [...order].reverse().forEach((number, index) => {
      const place = back - index;
      const y = index * GAP;
      const paint = PAINTS[(number - 1) % PAINTS.length];
      stage.box([0.3, y, 0], [3.9, 0.22, 2.5], PAINT.paper);
      stage.box([0.3, y + 0.22, 2.05], [3.9, 0.05, 0.45], paint);
      stage.sign('left', [0.85, y + 0.27, 2.14], String(number), 0.42);
      if (place === 0) {
        stage.box([0.6, y + 0.22, 0.3], [3.3, 0.04, 1.5], paint);
        stage.sign('left', [2.25, y + 0.26, 0.62], String(number), 1.2);
      }
    });
    stage.person([5, 5.6, 0], 1, YELLOW);
  };
}
