import { formatCount } from './usage-format';

export type BarTone = 'passed' | 'failed' | 'compile' | 'runtime' | 'timeout' | 'neutral';

export interface BarSeries {
  readonly label: string;
  readonly tone: BarTone;
  readonly values: readonly number[];
}

export interface BarChart {
  readonly title: string;
  readonly labels: readonly string[];
  readonly series: readonly BarSeries[];
}

export interface PlottedSeries {
  readonly tone: BarTone;
  readonly path: string;
}

export interface ScaleLine {
  readonly y: number;
  readonly label: string;
}

export interface DateTick {
  readonly at: number;
  readonly label: string;
  readonly wideOnly: boolean;
}

export interface BarPlot {
  readonly viewBox: string;
  readonly minWidth: number;
  readonly bars: readonly PlottedSeries[];
  readonly scale: readonly ScaleLine[];
  readonly ticks: readonly DateTick[];
}

export const PLOT_TOP = 10;
export const PLOT_HEIGHT = 180;
export const CHART_HEIGHT = 216;

const SLOT = 60;
const WIDEST_BAR = 42;
const MIN_SLOT_PX = 6;
const NARROW_PLOT_PX = 160;
const WIDE_PLOT_PX = 440;
const MOST_STEPS = 4;
const CHARACTER_PX = 6.2;
const LABEL_GAP_PX = 14;

function scaleStep(peak: number): number {
  for (let unit = 1; ; unit *= 10) {
    const step = [unit, 2 * unit, 5 * unit].find((candidate) => peak <= candidate * MOST_STEPS);
    if (step !== undefined) return step;
  }
}

function scaleLines(top: number, step: number): ScaleLine[] {
  return Array.from({ length: top / step + 1 }, (_, index) => ({
    y: PLOT_TOP + PLOT_HEIGHT - Math.round((index * step * PLOT_HEIGHT) / top),
    label: formatCount(index * step),
  }));
}

function dateStep(count: number, plotPx: number, labelPx: number): number {
  const slotPx = Math.max(MIN_SLOT_PX, plotPx / count);
  let step = 1;
  while (step * slotPx < labelPx) step *= 2;
  return step;
}

function dateTicks(labels: readonly string[]): DateTick[] {
  const longest = Math.max(0, ...labels.map((label) => label.length));
  const labelPx = longest * CHARACTER_PX + LABEL_GAP_PX;
  const narrow = dateStep(labels.length, NARROW_PLOT_PX, labelPx);
  const wide = dateStep(labels.length, WIDE_PLOT_PX, labelPx);
  return labels.flatMap((label, index) =>
    index % wide === 0
      ? [{ at: ((index + 0.5) * 100) / labels.length, label, wideOnly: index % narrow !== 0 }]
      : [],
  );
}

export function plotBars({ labels, series }: BarChart): BarPlot {
  const totals = labels.map((_, index) =>
    series.reduce((sum, { values }) => sum + (values[index] ?? 0), 0),
  );
  const peak = Math.max(0, ...totals);
  const step = scaleStep(peak);
  const top = Math.max(1, Math.ceil(peak / step)) * step;
  const barWidth = Math.min(WIDEST_BAR, 2 * labels.length);
  const margin = (SLOT - barWidth) / 2;
  const stacked = labels.map(() => 0);
  const bars = series.map(({ tone, values }) => {
    const path = values.map((value, index) => {
      if (value === 0) return '';
      stacked[index] = (stacked[index] ?? 0) + value;
      const y = top - stacked[index];
      return `M${index * SLOT + margin} ${y}h${barWidth}v${value}h-${barWidth}z`;
    });
    return { tone, path: path.join('') };
  });
  return {
    viewBox: `0 0 ${labels.length * SLOT} ${top}`,
    minWidth: labels.length * MIN_SLOT_PX,
    bars: bars.filter(({ path }) => path !== ''),
    scale: scaleLines(top, step),
    ticks: dateTicks(labels),
  };
}
