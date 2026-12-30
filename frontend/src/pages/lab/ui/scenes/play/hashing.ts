import { PAINT, type Scene } from '../../../../../shared/ui/miniature';
import { OLD_TABLE } from '../../exercise/scene/hashing/bigger-table';
import { RED } from '../looks';

export const HASHING_VIEW = { origin: [250, 200], unit: 44, viewBox: '-9 39 625 511' } as const;

const LENGTH = 8;

// The old drawers are behind, and get grey once they were looked at. The new ones are in front.
export function biggerTable(table: readonly number[], looked: number): Scene {
  const wide = LENGTH / table.length;
  return (stage) => {
    stage.island([-0.7, -0.7], [9.4, 6.6], PAINT.lilac, 2.4);
    OLD_TABLE.forEach((key, drawer) => {
      const gone = drawer < looked;
      const paint = drawer === looked ? PAINT.sun : gone ? PAINT.mist : PAINT.sky;
      stage.box([drawer * 1.35, 0.2, 0], [1.25, 1.1, 1.5], paint);
      stage.sign('left', [drawer * 1.35 + 0.62, 1.3, 0.75], gone ? '' : String(key), 0.6);
      stage.sign('left', [drawer * 1.35 + 0.62, 1.3, 0.2], String(drawer), 0.34);
    });
    table.forEach((key, drawer) => {
      const x = drawer * wide;
      stage.box([x, 3.4, 0], [wide - 0.08, 1.1, 1.2], key === 0 ? PAINT.paper : PAINT.sun);
      stage.sign('left', [x + wide / 2 - 0.04, 4.5, 0.6], String(key), 0.44);
      stage.sign('left', [x + wide / 2 - 0.04, 4.5, 0.14], String(drawer), 0.3);
    });
    stage.person([7.6, 1.6, 0], 0.95, RED);
  };
}

// Above each locker, the members that it got, one on top of the other.
export function rowOfLockers(spreadOut: readonly (readonly number[])[]): Scene {
  const count = Math.max(1, spreadOut.length);
  const wide = LENGTH / count;
  return (stage) => {
    stage.island([-0.7, -0.7], [9.4, 5.4], PAINT.mint, 2.4);
    if (spreadOut.length === 0) stage.box([0, 1, 0], [LENGTH - 0.08, 1.2, 1], PAINT.mist);
    spreadOut.forEach((members, locker) => {
      const x = locker * wide;
      stage.box([x, 1, 0], [wide - 0.08, 1.2, 1], PAINT.sky);
      stage.sign('left', [x + wide / 2, 2.2, 0.3], String(locker), 0.5);
      members.forEach((member, index) => {
        const paint = members.length === 1 ? PAINT.sun : PAINT.rose;
        stage.box([x + 0.08, 1.15, 1 + index * 0.52], [wide - 0.24, 0.9, 0.5], paint);
        stage.sign('left', [x + wide / 2, 2.05, 1.12 + index * 0.52], String(member), 0.36);
      });
    });
    stage.person([4, 3.9, 0], 0.95, RED);
  };
}
