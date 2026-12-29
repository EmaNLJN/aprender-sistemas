import { LAMP, PAINT, type Scene, type Stage } from '../../../../../shared/ui/miniature';

export const WORLDS_VIEW = { origin: [290, 235], unit: 42, viewBox: '74 44 492 486' } as const;

const FRAMES = [0, 1, 2, 3, 4, 5, 6, 7] as const;
const COLUMNS = 4;
const HEIGHT = 2.9;

const frameCorner = (frame: number): readonly [number, number] => [
  (frame % COLUMNS) * 1.75,
  1.2 + Math.floor(frame / COLUMNS) * 2.4,
];

const WORLDS = {
  A: { x: -0.4, y: 0.2, paint: PAINT.lilac },
  B: { x: 4.6, y: -0.4, paint: PAINT.rose },
} as const;

function world(stage: Stage, name: 'A' | 'B', chosen: boolean): void {
  const { x, y, paint } = WORLDS[name];
  stage.box([x, y, HEIGHT], [2.4, 2, 0.35], chosen ? PAINT.sun : PAINT.mist);
  stage.box([x + 0.45, y + 0.3, HEIGHT + 0.35], [1.5, 1.2, 1], paint);
  stage.box([x + 0.33, y + 0.18, HEIGHT + 1.35], [1.74, 1.44, 0.18], PAINT.cream);
  stage.sign('left', [x + 1.2, y + 1.5, HEIGHT + 0.55], name, 0.8);
}

// Two programs live upstairs. Each one falls through its own map into the real memory.
export function twoMaps(program: 'A' | 'B', frame: number): Scene {
  return (stage) => {
    stage.box([-0.3, 0.9, -0.3], [7.5, 4.6, 0.3], PAINT.water);
    FRAMES.forEach((index) => {
      const [x, y] = frameCorner(index);
      stage.box([x, y, 0], [1.6, 1.5, 0.6], index === frame ? PAINT.sun : PAINT.paper);
      stage.sign('left', [x + 0.8, y + 1.5, 0.15], String(index), 0.46);
    });
    const { x, y } = WORLDS[program];
    const [left, top] = frameCorner(frame);
    stage.face(
      [
        [x + 0.7, y + 1, HEIGHT],
        [x + 1.7, y + 1, HEIGHT],
        [left + 1.4, top + 0.8, 0.6],
        [left + 0.2, top + 0.8, 0.6],
      ],
      LAMP,
      { opacity: 0.75 },
    );
    world(stage, 'B', program === 'B');
    world(stage, 'A', program === 'A');
  };
}
