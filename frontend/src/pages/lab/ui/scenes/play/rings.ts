import { DARKNESS, LAMP, PAINT, type Scene } from '../../../../../shared/ui/miniature';
import { BLUE, FLAG_RED, PURPLE } from '../looks';

export const GATE_VIEW = { origin: [260, 215], unit: 42, viewBox: '6 108 604 446' } as const;
export type GateAnswer = 'waiting' | 'done' | 'refused';

// The processor lives behind a barrier: it opens for the orders it is going to obey.
export function ringGate(ring: 0 | 3, answer: GateAnswer): Scene {
  const open = answer === 'done';
  return (stage) => {
    stage.island([-0.7, -0.7], [9.4, 6.8], PAINT.cream, 2.4);
    stage.box([1.6, 0.2, 0], [3.6, 2, 2.8], PAINT.lilac);
    stage.box([1.45, 0.05, 2.8], [3.9, 2.3, 0.24], PAINT.night);
    stage.door('left', [2.8, 2.2, 0], [1.1, 1.6], PAINT.lilac.top, open ? LAMP : DARKNESS);
    stage.sign('left', [3.35, 2.2, 1.95], 'ring 0', 0.56);
    stage.flag([4.6, 0.6, 3.04], 1.4, FLAG_RED);
    stage.box([-0.2, 3.1, 0], [1.4, 0.36, 0.95], PAINT.paper);
    stage.box([1.2, 2.95, 0], [0.6, 0.6, 2.1], PAINT.night);
    stage.box([1.3, 3.55, 1.35], [0.4, 0.05, 0.4], answer === 'refused' ? PAINT.brick : PAINT.mist);
    stage.box([1.3, 3.55, 0.75], [0.4, 0.05, 0.4], open ? PAINT.mint : PAINT.mist);
    [0, 1, 2, 3].forEach((piece) => {
      const paint = piece % 2 === 0 ? PAINT.brick : PAINT.paper;
      if (open) stage.box([1.42, 3.16, 2.1 + piece * 0.55], [0.18, 0.18, 0.55], paint);
      else stage.box([1.8 + piece * 0.78, 3.16, 0.95], [0.78, 0.18, 0.2], paint);
    });
    stage.box([4.95, 2.95, 0], [0.5, 0.6, 1], PAINT.night);
    stage.box([5.45, 3.1, 0], [2.6, 0.36, 0.95], PAINT.paper);
    const look = ring === 0 ? PURPLE : BLUE;
    stage.person(open ? [3.3, 2.75, 0] : [3.3, 4.7, 0], 1.05, look);
    stage.box([6.1, 4.3, 0], [1.3, 0.9, 0.7], ring === 0 ? PAINT.lilac : PAINT.sky);
    stage.sign('left', [6.75, 5.2, 0.24], `ring ${ring}`, 0.42);
  };
}
