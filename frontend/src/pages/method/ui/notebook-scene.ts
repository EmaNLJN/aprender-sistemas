import { PAINT, type Scene } from '../../../shared/ui/miniature';

export const notebookScene: Scene = (stage) => {
  stage.island([-0.8, -0.8], [6.4, 5], PAINT.mint, 1.6);
  stage.box([0, 0, 0], [3.9, 3.2, 0.34], PAINT.brick);
  stage.box([0.08, 0.06, 0.34], [3.75, 3, 0.12], PAINT.paper);
  for (let line = 0; line < 5; line += 1) {
    const end = 3.3 - (line % 2) * 0.8;
    const y = 0.55 + line * 0.48;
    stage.face(
      [
        [0.5, y, 0.47],
        [end, y, 0.47],
        [end, y + 0.08, 0.47],
        [0.5, y + 0.08, 0.47],
      ],
      PAINT.mist.right,
    );
  }
  stage.box([4.4, 0.4, 0], [0.9, 0.9, 1.2], PAINT.lilac);
  [
    { offset: 0.12, paint: PAINT.sun },
    { offset: 0.36, paint: PAINT.brick },
    { offset: 0.6, paint: PAINT.sky },
  ].forEach(({ offset, paint }) => {
    stage.box([4.4 + offset, 0.75, 1.2], [0.16, 0.16, 0.9 + offset], paint);
  });
  stage.person([4.7, 2.9, 0], 0.8, { coat: { ...PAINT.sky, left: PAINT.sky.right } });
};
