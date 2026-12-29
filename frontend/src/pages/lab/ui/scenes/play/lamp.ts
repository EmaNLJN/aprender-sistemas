import { LAMP, PAINT, type Paint, type Spot, type Stage } from '../../../../../shared/ui/miniature';

const LIT: Paint = { ...PAINT.sun, left: LAMP };

// A lamp on its foot, with what it is worth written in front.
export function lamp(
  stage: Stage,
  [x, y, z]: Spot,
  weight: number,
  lit: boolean,
  foot: Paint,
): void {
  stage.box([x, y, z], [0.8, 0.8, 0.7], foot);
  stage.sign('left', [x + 0.4, y + 0.8, z + 0.2], String(weight), 0.36);
  stage.dome([x + 0.4, y + 0.4, z + 0.86], 0.36, lit ? LIT : PAINT.mist);
}
