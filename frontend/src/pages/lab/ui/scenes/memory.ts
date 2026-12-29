import { PAINT, type Scene } from '../../../../shared/ui/miniature';
import { BLUE, GREEN, RED, YELLOW } from './looks';

// The whole map is a wall of books; the note on the fridge has the page everybody asks for.
export const fridgeNotes: Scene = (stage) => {
  stage.island([-0.9, -0.8], [8, 6], PAINT.cream, 2.4);
  stage.box([3.2, 0, 0], [3.4, 1.2, 4.4], PAINT.brick);
  [0, 1, 2, 3].forEach((shelf) => {
    [PAINT.sky, PAINT.mint, PAINT.lilac, PAINT.paper, PAINT.rose].forEach((paint, book) => {
      const height = 0.6 + ((shelf + book) % 3) * 0.1;
      stage.box([3.45 + book * 0.6, 1.2, 0.25 + shelf * 1.05], [0.5, 0.16, height], paint);
    });
  });
  stage.box([0, 0, 0], [2.4, 2, 2.6], PAINT.sky);
  stage.box([0, 0, 2.7], [2.4, 2, 1.7], PAINT.sky);
  stage.box([0.2, 2, 1.3], [0.12, 0.12, 0.9], PAINT.paper);
  stage.box([0.2, 2, 3], [0.12, 0.12, 0.7], PAINT.paper);
  stage.box([0.8, 2, 3.1], [0.65, 0.06, 0.8], PAINT.sun);
  stage.box([1.6, 2, 3.4], [0.5, 0.06, 0.5], PAINT.rose);
  stage.box([1.2, 2, 1.5], [0.6, 0.06, 0.6], PAINT.mint);
  stage.person([1.3, 3.3, 0], 0.95, RED);
};

// The customs of the memory: a barrier, a light for each permission, and somebody who has to ask.
export const customsGate: Scene = (stage) => {
  stage.island([-0.9, -0.8], [8.2, 6.4], PAINT.mint, 2.4);
  stage.box([-0.4, 1.9, 0], [7.4, 1.9, 0.1], PAINT.paper);
  stage.box([0.2, 0, 0], [2.6, 1.6, 2.6], PAINT.lilac);
  stage.box([0, -0.2, 2.6], [3, 2, 0.24], PAINT.brick);
  stage.box([0.6, 1.6, 1.1], [1.6, 0.06, 1], PAINT.night);
  stage.person([1.3, 1.62, 0.8], 0.6, BLUE);
  stage.box([4.3, 0.6, 0], [0.24, 0.24, 1.6], PAINT.cream);
  stage.box([4, 0.45, 1.6], [0.8, 0.5, 2.1], PAINT.night);
  [PAINT.mint, PAINT.sun, PAINT.brick].forEach((paint, light) => {
    stage.box([4.17, 0.95, 1.8 + light * 0.62], [0.46, 0.1, 0.46], paint);
  });
  stage.box([3.1, 1.75, 0], [0.4, 0.4, 1.1], PAINT.brick);
  [PAINT.paper, PAINT.brick, PAINT.paper, PAINT.brick].forEach((paint, piece) => {
    stage.box([3.22, 2.15 + piece * 0.6, 0.85], [0.16, 0.6, 0.18], paint);
  });
  stage.person([1.5, 3.1, 0.1], 0.95, YELLOW);
  stage.box([0.6, 3.2, 0.1], [0.6, 0.35, 0.5], PAINT.rose);
  stage.person([5.4, 2.9, 0.1], 0.95, GREEN);
};
