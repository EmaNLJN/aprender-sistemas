import { PAINT, type Scene, type Stage } from '../../../../../shared/ui/miniature';
import type { Place } from '../../exercise/scene/moneybox/moneybox';
import { BLUE, FLAG_RED, GREEN, RED } from '../looks';

export const MONEYBOX_VIEW = { origin: [250, 200], unit: 44, viewBox: '-48 158 649 406' } as const;

const LOOKS = [RED, BLUE, GREEN] as const;
const SEATS = [0.4, 2.9, 5.4] as const;

function piggy(stage: Stage, x: number, y: number, z: number): void {
  stage.box([x + 0.2, y + 0.2, z], [0.3, 0.3, 0.35], PAINT.rose);
  stage.box([x + 1.3, y + 0.2, z], [0.3, 0.3, 0.35], PAINT.rose);
  stage.box([x, y, z + 0.3], [1.8, 1.1, 1.1], PAINT.rose);
  stage.box([x + 1.8, y + 0.3, z + 0.55], [0.22, 0.5, 0.42], PAINT.brick);
  stage.box([x + 0.55, y + 0.45, z + 1.4], [0.7, 0.16, 0.03], PAINT.night);
  stage.box([x + 0.2, y + 1.1, z + 0.35], [0.28, 0.02, 0.28], PAINT.night);
}

// Who is inside stands on the platform, next to the box. When the rule breaks, everything stops.
export function moneybox(places: readonly Place[], cut: boolean): Scene {
  const changing = places.includes('cambiando');
  const floor = cut ? PAINT.mist : changing ? PAINT.sun : PAINT.mint;
  return (stage) => {
    stage.island([-0.7, -0.7], [9, 7.6], PAINT.lilac, 2.4);
    stage.box([0, 0, 0], [7.4, 3.4, 0.7], floor);
    stage.box([2.6, 0.3, 0.7], [2.2, 1.4, 0.3], PAINT.cream);
    piggy(stage, 2.8, 0.45, 1);
    if (cut) stage.flag([6.6, 0.6, 0.7], 1.8, FLAG_RED);
    places.forEach((place, index) => {
      if (place !== 'afuera') stage.person([SEATS[index] + 0.8, 2.8, 0.7], 1, LOOKS[index]);
    });
    places.forEach((place, index) => {
      if (place === 'afuera') stage.person([SEATS[index] + 0.8, 5.7, 0], 1, LOOKS[index]);
    });
  };
}
