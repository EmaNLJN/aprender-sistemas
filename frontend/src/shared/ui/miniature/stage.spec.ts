import { describe, expect, it } from 'vitest';
import { PAINT } from './paint';
import { createStage, project, type PathShape } from './stage';

const VIEW = { origin: [100, 50], unit: 10 } as const;

describe('the isometric projection', () => {
  it('puts the corner of the scene on its origin', () => {
    expect(project(VIEW, [0, 0, 0])).toEqual([100, 50]);
  });

  it('goes right and down along x, left and down along y, and straight up along z', () => {
    const [alongX, alongY, up] = [
      project(VIEW, [2, 0, 0]),
      project(VIEW, [0, 2, 0]),
      project(VIEW, [0, 0, 2]),
    ];

    expect(alongX[0]).toBeCloseTo(117.32, 2);
    expect(alongX[1]).toBeCloseTo(60, 5);
    expect(alongY[0]).toBeCloseTo(82.68, 2);
    expect(alongY[1]).toBeCloseTo(60, 5);
    expect(up).toEqual([100, 30]);
  });
});

describe('the stage', () => {
  it('draws a box with its three visible sides, each with its light', () => {
    const stage = createStage({ origin: [0, 0], unit: 10 });

    stage.box([0, 0, 0], [1, 1, 1], PAINT.rose);

    expect(stage.shapes).toEqual([
      { kind: 'path', d: 'M-8.7 5L0 10L0 0L-8.7 -5Z', fill: 'var(--paint-rose-left)' },
      { kind: 'path', d: 'M8.7 5L0 10L0 0L8.7 -5Z', fill: 'var(--paint-rose-right)' },
      { kind: 'path', d: 'M0 -10L8.7 -5L0 0L-8.7 -5Z', fill: 'var(--paint-rose-top)' },
    ]);
  });

  it('draws what comes later over what came before', () => {
    const stage = createStage(VIEW);

    stage.box([0, 0, 0], [1, 1, 1], PAINT.sky);
    stage.door('left', [0.2, 1, 0], [0.6, 0.8], PAINT.cream.top);

    const fills = stage.shapes.map((shape) => (shape as PathShape).fill);
    expect(fills.slice(-2)).toEqual(['var(--paint-cream-top)', 'var(--miniature-darkness)']);
  });

  it('writes a sign that leans with its wall', () => {
    const stage = createStage({ origin: [0, 0], unit: 10 });

    stage.sign('left', [0, 0, 1], '45', 0.5);
    stage.sign('right', [0, 0, 1], '45', 0.5);

    expect(stage.shapes).toEqual([
      { kind: 'text', text: '45', size: 5, transform: 'matrix(0.866 0.5 0 1 0 -10)' },
      { kind: 'text', text: '45', size: 5, transform: 'matrix(0.866 -0.5 0 1 0 -10)' },
    ]);
  });

  it('makes each step of a staircase lower than the one before', () => {
    const stage = createStage({ origin: [0, 0], unit: 10 });

    stage.stairs([0, 0, 0], { towards: 'left', count: 3, width: 1, run: 1, rise: 1 }, PAINT.sun);

    const tops = stage.shapes.filter((shape) => (shape as PathShape).fill === PAINT.sun.top);
    expect(tops.map((top) => (top as PathShape).d)).toEqual([
      'M0 -30L8.7 -25L0 -20L-8.7 -25Z',
      'M-8.7 -15L0 -10L-8.7 -5L-17.3 -10Z',
      'M-17.3 0L-8.7 5L-17.3 10L-26 5Z',
    ]);
  });
});
