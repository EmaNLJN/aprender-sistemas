import { describe, expect, it } from 'vitest';
import { plotBars, type BarChart } from './bar-chart';

function chartOf(...values: number[][]): BarChart {
  const tones = ['passed', 'failed'] as const;
  return {
    title: 'Intentos por resultado',
    labels: (values[0] ?? []).map((_, index) => `${(index % 28) + 1}/10`),
    series: values.map((series, index) => ({
      label: `Serie ${index + 1}`,
      tone: tones[index] ?? 'neutral',
      values: series,
    })),
  };
}

describe('the bars', () => {
  it('stacks each series on the ones before it, from the bottom up', () => {
    const plot = plotBars(chartOf([1, 0], [2, 1]));
    expect(plot.viewBox).toBe('0 0 120 3');
    expect(plot.bars).toEqual([
      { tone: 'passed', path: 'M28 2h4v1h-4z' },
      { tone: 'failed', path: 'M28 0h4v2h-4zM88 2h4v1h-4z' },
    ]);
  });

  it('leaves out a series without a value, and draws nothing in a period without any', () => {
    expect(plotBars(chartOf([0, 0], [0, 3])).bars.map((bar) => bar.tone)).toEqual(['failed']);
    expect(plotBars(chartOf([0, 0])).bars).toEqual([]);
  });

  it('gives a few intervals thin bars, and many intervals most of their slot', () => {
    const wide = (count: number) => plotBars(chartOf(Array<number>(count).fill(1))).bars[0]?.path;
    expect(wide(1)).toBe('M29 0h2v1h-2z');
    expect(wide(30)).toMatch(/^M9 0h42v1h-42zM69 0/);
  });

  it('asks for at least 6 px per interval', () => {
    expect(plotBars(chartOf([1, 1, 1, 1, 1, 1, 1])).minWidth).toBe(42);
    expect(plotBars(chartOf(Array<number>(366).fill(1))).minWidth).toBe(2196);
  });
});

describe('the scale', () => {
  it.each([
    [0, ['0', '1']],
    [3, ['0', '1', '2', '3']],
    [33, ['0', '10', '20', '30', '40']],
    [1200, ['0', '500', '1.000', '1.500']],
  ])('counts in whole and round steps from zero up to a peak of %i', (peak, labels) => {
    expect(plotBars(chartOf([peak])).scale.map((line) => line.label)).toEqual(labels);
  });

  it('measures the peak on the whole stack', () => {
    const { scale, viewBox } = plotBars(chartOf([2, 0], [1, 1]));
    expect(viewBox).toBe('0 0 120 3');
    expect(scale.map((line) => line.y)).toEqual([190, 130, 70, 10]);
  });
});

describe('the dates below the bars', () => {
  it('centers each one under its bar', () => {
    const { ticks } = plotBars(chartOf([1, 1, 1, 1]));
    expect(ticks.map((tick) => [tick.label, tick.at])).toEqual([
      ['1/10', 12.5],
      ['2/10', 37.5],
      ['3/10', 62.5],
      ['4/10', 87.5],
    ]);
  });

  it('marks the ones that only fit in a wide window', () => {
    const { ticks } = plotBars(chartOf([1, 1, 1, 1, 1, 1, 1]));
    expect(ticks.map((tick) => tick.wideOnly)).toEqual([
      false,
      true,
      false,
      true,
      false,
      true,
      false,
    ]);
  });

  it('skips the ones that would run over each other', () => {
    const { ticks } = plotBars(chartOf(Array<number>(366).fill(1)));
    expect(ticks.slice(0, 3).map((tick) => tick.label)).toEqual(['1/10', '9/10', '17/10']);
    expect(ticks.some((tick) => tick.wideOnly)).toBe(false);
  });
});
