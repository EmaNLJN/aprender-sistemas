import { PAINT, type Scene } from '../../../../shared/ui/miniature';
import { RED } from './looks';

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
