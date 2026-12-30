import { PAINT, type Scene } from '../../../../../shared/ui/miniature';
import { FLOORS } from '../../exercise/scene/express/coin-floors';
import { LINES, STATIONS } from '../../exercise/scene/express/three-lines';
import { BLUE, RED } from '../looks';

export const LINES_VIEW = { origin: [250, 200], unit: 44, viewBox: '52 83 606 456' } as const;
export const FLOORS_VIEW = { origin: [250, 200], unit: 44, viewBox: '36 -74 542 576' } as const;

const LINE_PAINTS = [PAINT.mint, PAINT.sun, PAINT.brick] as const;
const STATION = 1.15;

// A layer for each line that stops there. The one that you travel in is the wide one.
export function threeLines(at: number, line: number): Scene {
  return (stage) => {
    stage.island([-0.7, -0.7], [STATIONS.length * STATION + 1.3, 5], PAINT.sky, 2.4);
    stage.box([-0.3, 1.3, 0], [STATIONS.length * STATION + 0.5, 0.2, 0.12], PAINT.night);
    STATIONS.forEach((station, place) => {
      const x = place * STATION;
      LINE_PAINTS.slice(0, LINES[place]).forEach((paint, layer) => {
        const wide = layer + 1 === line ? 0 : 0.1;
        stage.box([x + wide, 0.7 + wide, layer * 0.6], [1 - 2 * wide, 1.5 - 2 * wide, 0.56], paint);
      });
      stage.sign('left', [x + 0.5, 2.2, 0.12], String(station), 0.42);
      if (place === at) stage.person([x + 0.5, 1.4, LINES[place] * 0.6], 0.9, RED);
    });
  };
}

const MOST_WAYS = 5;
const DOOR = 1.15;

// Each floor has a door for each way that gets there. The one that is being decided is lit.
export function coinFloors(floors: readonly number[], ways: number): Scene {
  return (stage) => {
    stage.island([-0.7, -0.7], [8.4, 5.4], PAINT.lilac, 2.4);
    for (let floor = 0; floor < FLOORS; floor += 1) {
      const z = floor * 0.95;
      const deciding = floor === floors.length;
      const count = deciding ? ways : (floors[floor] ?? 0);
      stage.box([0, 0, z], [6.4, 1.8, 0.9], deciding ? PAINT.cream : PAINT.paper);
      stage.sign('left', [0.35, 1.8, z + 0.25], String(floor + 1), 0.5);
      for (let way = 0; way < Math.min(count, MOST_WAYS); way += 1) {
        const paint = way === 0 ? PAINT.mint : PAINT.sun;
        stage.box([0.75 + way * DOOR, 1.8, z + 0.06], [0.9, 0.06, 0.72], paint);
        stage.sign('left', [1.2 + way * DOOR, 1.86, z + 0.22], String(way + 1), 0.42);
      }
    }
    stage.box([-0.15, -0.15, FLOORS * 0.95], [6.7, 2.1, 0.2], PAINT.brick);
    stage.dome([3.6, 3.6, 0.3], 0.42, PAINT.sun);
    stage.person([2.4, 3.6, 0], 0.95, BLUE);
  };
}
