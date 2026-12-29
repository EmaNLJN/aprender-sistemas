import { LAMP, PAINT, type Scene } from '../../../../../shared/ui/miniature';
import { FLAG_RED, RED } from '../looks';

export const MMU_VIEW = { origin: [250, 200], unit: 44, viewBox: '-48 94 657 474' } as const;

const HOUSES = [
  { at: [0, 0], name: 'recuerdos', paint: PAINT.sun },
  { at: [4.2, 0], name: 'mapa', paint: PAINT.sky },
  { at: [0, 3.4], name: 'kernel', paint: PAINT.lilac },
  { at: [4.2, 3.4], name: 'permisos', paint: PAINT.rose },
] as const;

const WIDTH = 3.2;

// Four houses. The ones that the address went through have their light on, or a flag if they said no.
export function wholeMmu(answers: readonly (boolean | undefined)[]): Scene {
  return (stage) => {
    stage.island([-0.7, -0.7], [9.2, 7.6], PAINT.mint, 2.4);
    HOUSES.forEach(({ at: [x, y], name, paint }, index) => {
      const answer = answers[index];
      const visited = answer !== undefined;
      stage.box([x, y, 0], [WIDTH, 1.9, 1.9], visited ? paint : PAINT.mist);
      stage.box([x - 0.12, y - 0.12, 1.9], [WIDTH + 0.24, 2.14, 0.2], PAINT.cream);
      stage.box([x + 0.15, y + 1.9, 1.15], [WIDTH - 0.3, 0.05, 0.6], PAINT.paper);
      stage.sign('left', [x + WIDTH / 2, y + 1.95, 1.32], name, 0.42);
      stage.door(
        'left',
        [x + WIDTH / 2 - 0.32, y + 1.9, 0],
        [0.64, 1],
        PAINT.cream.top,
        visited ? LAMP : PAINT.night.top,
      );
      if (answer === false) stage.flag([x + WIDTH / 2, y + 0.9, 2.1], 1.1, FLAG_RED);
    });
    stage.person([3.7, 6.1, 0], 0.95, RED);
  };
}
