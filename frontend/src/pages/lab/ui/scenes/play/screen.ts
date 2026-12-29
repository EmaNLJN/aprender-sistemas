import { DARKNESS, PAINT, type Scene } from '../../../../../shared/ui/miniature';
import { PLACES } from '../../exercise/scene/screen/memory-screen';
import { BLUE } from '../looks';

export const SCREEN_VIEW = { origin: [265, 205], unit: 44, viewBox: '14 44 602 498' } as const;

const BLUE_BACKGROUND = 1;
const WHITE = 'var(--color-white)';
const INKS: Readonly<Record<number, string>> = {
  2: PAINT.mint.left,
  4: PAINT.brick.left,
  15: WHITE,
};

// The screen shows, all the time, the ten numbers that are in front of it.
export function memoryScreen(memory: readonly number[], place: number): Scene {
  return (stage) => {
    stage.island([-0.7, -0.7], [9, 6.4], PAINT.mint, 2.4);
    stage.box([1.4, 0.3, 0], [4.8, 1.2, 0.35], PAINT.cream);
    stage.box([0.4, 0, 0.35], [6.8, 1.6, 3.3], PAINT.cream);
    stage.box([0.75, 1.6, 0.75], [6.1, 0.06, 2.5], PAINT.night);
    PLACES.forEach((index) => {
      const x = 0.95 + index * 1.17;
      const [letter, color] = [memory[index * 2], memory[index * 2 + 1]];
      if (Math.floor(color / 16) === BLUE_BACKGROUND)
        stage.box([x, 1.66, 1.3], [1.05, 0.02, 1.4], PAINT.sky);
      if (letter !== 0)
        stage.sign(
          'left',
          [x + 0.52, 1.68, 1.62],
          String.fromCharCode(letter),
          1.05,
          INKS[color % 16] ?? WHITE,
        );
      if (index === place) stage.box([x + 0.1, 1.68, 1.1], [0.85, 0.02, 0.12], PAINT.sun);
    });
    memory.forEach((value, cell) => {
      const x = cell * 0.78;
      const here = Math.floor(cell / 2) === place;
      const paint = value !== 0 ? PAINT.sun : here ? PAINT.lilac : PAINT.paper;
      stage.box([x, 3.4, 0], [0.7, 0.8, 0.75], paint);
      stage.sign('left', [x + 0.35, 4.2, 0.24], String(value), 0.36, DARKNESS);
    });
    stage.person([7.2, 2.6, 0], 0.95, BLUE);
  };
}
