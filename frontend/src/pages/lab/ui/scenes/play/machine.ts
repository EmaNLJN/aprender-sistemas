import { PAINT, type Scene } from '../../../../../shared/ui/miniature';
import { BLUE } from '../looks';

export const MACHINE_VIEW = { origin: [275, 170], unit: 44, viewBox: '24 42 602 480' } as const;

interface MachinePicture {
  readonly memory: readonly number[];
  readonly registers: readonly number[];
  readonly names: readonly string[];
  readonly place: number;
  readonly stopped: boolean;
}

const ROW = 7.6;

// Behind, the drawers of the registers; in front, the memory, with somebody at the next order.
export function stepMachine({ memory, registers, names, place, stopped }: MachinePicture): Scene {
  const width = ROW / memory.length;
  const drawer = names.length === 1 ? 4.2 : 2.9;
  return (stage) => {
    stage.island([-0.7, -0.7], [9, 6.8], PAINT.lilac, 2.4);
    registers.forEach((value, index) => {
      const x = 0.5 + index * (drawer + 0.5);
      stage.box([x, 0.2, 0], [drawer, 1.4, 2.8], index === 0 ? PAINT.sky : PAINT.rose);
      stage.box([x - 0.12, 0.08, 2.8], [drawer + 0.24, 1.64, 0.2], PAINT.cream);
      stage.box([x + 0.25, 1.6, 1.15], [drawer - 0.5, 0.08, 0.95], PAINT.paper);
      stage.sign('left', [x + drawer / 2, 1.6, 2.25], names[index], 0.46);
      stage.sign('left', [x + drawer / 2, 1.68, 1.34], String(value), 0.78);
    });
    memory.forEach((value, cell) => {
      const here = cell === place;
      const x = cell * width;
      const height = here ? 1.05 : 0.8;
      const paint = here ? (stopped ? PAINT.brick : PAINT.sun) : PAINT.paper;
      stage.box([x, 3.7, 0], [width * 0.88, 1, height], paint);
      stage.sign('left', [x + width * 0.44, 4.7, 0.24], String(value), Math.min(0.6, width * 0.44));
    });
    stage.box([8, 0.4, 0], [0.16, 0.16, 1.5], PAINT.night);
    stage.dome([8.08, 0.48, 1.5], 0.3, stopped ? PAINT.brick : PAINT.mint);
    stage.person([place * width + width * 0.44, 4.2, 1.05], 0.95, BLUE);
  };
}
