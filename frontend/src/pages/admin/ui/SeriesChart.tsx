import { useId, useMemo } from 'react';
import {
  CHART_HEIGHT,
  PLOT_HEIGHT,
  PLOT_TOP,
  plotBars,
  type BarChart,
  type BarSeries,
} from '../model/bar-chart';

interface SeriesChartProps {
  readonly chart: BarChart;
  readonly summary: string;
}

interface LegendProps {
  readonly title: string;
  readonly series: readonly BarSeries[];
}

const Legend = ({ title, series }: LegendProps) => (
  <ul className="usage-legend" aria-label={`Leyenda de ${title}`}>
    {series.map(({ label, tone }) => (
      <li key={label}>
        <span className={`usage-swatch usage-tone-${tone}`} aria-hidden="true" />
        {label}
      </li>
    ))}
  </ul>
);

const SeriesChart = ({ chart, summary }: SeriesChartProps) => {
  const captionId = useId();
  const plot = useMemo(() => plotBars(chart), [chart]);
  return (
    <figure className="usage-chart">
      <figcaption id={captionId}>{chart.title}</figcaption>
      {chart.series.length > 1 ? <Legend title={chart.title} series={chart.series} /> : null}
      <div className="usage-chart-frame">
        <svg className="usage-scale" width="48" height={CHART_HEIGHT} aria-hidden="true">
          {plot.scale.map(({ y, label }) => (
            <text key={y} x="42" y={y} dy="4" textAnchor="end">
              {label}
            </text>
          ))}
        </svg>
        <div className="usage-chart-scroll" role="region" tabIndex={0} aria-labelledby={captionId}>
          <svg
            className="usage-plot"
            width={plot.minWidth}
            height={CHART_HEIGHT}
            aria-hidden="true"
          >
            {plot.scale.map(({ y }) => (
              <line key={y} x1="0" x2="100%" y1={y + 0.5} y2={y + 0.5} />
            ))}
            <svg
              y={PLOT_TOP}
              width="100%"
              height={PLOT_HEIGHT}
              viewBox={plot.viewBox}
              preserveAspectRatio="none"
            >
              {plot.bars.map(({ tone, path }) => (
                <path key={tone} className={`usage-tone-${tone}`} d={path} />
              ))}
            </svg>
            {plot.ticks.map(({ at, label, wideOnly }) => (
              <text
                key={at}
                className={wideOnly ? 'usage-tick-wide' : undefined}
                x={`${at}%`}
                y={CHART_HEIGHT - 8}
                textAnchor="middle"
              >
                {label}
              </text>
            ))}
          </svg>
        </div>
      </div>
      <p>{summary}</p>
    </figure>
  );
};

export default SeriesChart;
