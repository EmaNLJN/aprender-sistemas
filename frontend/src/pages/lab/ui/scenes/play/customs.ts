import { PAINT, type Scene } from '../../../../../shared/ui/miniature';
import { BLUE, PURPLE, YELLOW } from '../looks';

export const CUSTOMS_VIEW = { origin: [250, 200], unit: 44, viewBox: '-2 60 603 477' } as const;

interface CustomsPicture {
  readonly kernel: boolean;
  // Nothing while nobody has asked.
  readonly passes: boolean | null;
  readonly note: number | null;
}

const STRIPES = [PAINT.paper, PAINT.brick, PAINT.paper, PAINT.brick] as const;

// The barrier rises for who may pass. Who may not is left with a note, for the kernel to read.
export function customs({ kernel, passes, note }: CustomsPicture): Scene {
  const traveller = kernel ? PURPLE : YELLOW;
  return (stage) => {
    stage.island([-0.7, -0.7], [9, 6.4], PAINT.mint, 2.4);
    stage.box([-0.4, 2.3, 0], [8.4, 2.2, 0.08], PAINT.paper);
    stage.box([0.3, 0, 0], [3, 1.8, 2.7], PAINT.lilac);
    stage.box([0.1, -0.2, 2.7], [3.4, 2.2, 0.24], PAINT.brick);
    stage.box([0.8, 1.8, 1.1], [2, 0.06, 1.1], PAINT.night);
    stage.person([1.8, 1.86, 0.8], 0.68, BLUE);
    if (note !== null) {
      stage.box([5, 1, 0], [0.16, 0.16, 1.4], PAINT.night);
      stage.box([6.7, 1, 0], [0.16, 0.16, 1.4], PAINT.night);
      stage.box([4.7, 1, 1.2], [2.5, 0.12, 1.6], PAINT.paper);
      stage.sign('left', [5.95, 1.12, 1.55], String(note), 1.1);
    }
    if (passes) stage.person([6.4, 3.5, 0.08], 1, traveller);
    stage.box([4, 2, 0], [0.42, 0.42, 1.2], PAINT.brick);
    STRIPES.forEach((paint, piece) => {
      if (passes) stage.box([4.12, 2.12, 1.2 + piece * 0.6], [0.18, 0.18, 0.6], paint);
      else stage.box([4.12, 2.42 + piece * 0.6, 0.95], [0.18, 0.6, 0.18], paint);
    });
    if (!passes) stage.person([2.6, 3.7, 0.08], 1, traveller);
  };
}
