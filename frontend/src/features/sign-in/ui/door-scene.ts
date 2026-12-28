import { LAMP, PAINT, type Scene } from '../../../shared/ui/miniature';

export const DOOR_PICTURE_LABEL =
  'Una torre con la puerta abierta e iluminada, y una persona por entrar';

export const doorScene: Scene = (stage) => {
  stage.island([-1.2, -0.6], [5, 4.4], PAINT.cream, 2.6);
  stage.box([0, 0, 0], [2.6, 1.3, 4.1], PAINT.lilac);
  stage.box([-0.1, -0.1, 4.1], [2.8, 1.5, 0.18], PAINT.lilac);
  stage.dome([1.3, 0.65, 4.28], 0.85, PAINT.brick);
  stage.flag([1.3, 0.65, 5.1], 1.2, PAINT.sun.right);
  stage.door('left', [0.65, 1.3, 0], [1.3, 2.35], PAINT.lilac.top, LAMP);
  stage.person([1.6, 2.75, 0], 0.95, { coat: PAINT.brick });
  stage.box([2.9, 2.2, 0], [0.6, 0.6, 0.5], PAINT.sun);
};
