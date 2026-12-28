import { describe, expect, it } from 'vitest';
import { attemptsChart, attemptsSummary, studentsChart, studentsSummary } from './overview-series';
import { parseOverview } from './parse-usage';
import { overviewFactory, pointFactory, statsBody, type PointBody } from './usage.factory';

function seriesOf(points: PointBody[]) {
  return parseOverview(statsBody(overviewFactory.build({ series: points })))?.data.series ?? [];
}

const TWO_DAYS = seriesOf([
  pointFactory.build({
    start: '2026-10-01',
    attempts: { passed: 1, failed: 2, compileError: 0, runtimeError: 0, timeout: 0 },
    studentsWhoRan: 1,
  }),
  pointFactory.build({
    start: '2026-10-02',
    attempts: { passed: 20, failed: 5, compileError: 3, runtimeError: 1, timeout: 1 },
    studentsWhoRan: 3,
  }),
]);

describe('the series of the overview', () => {
  it('stacks the attempts by outcome, in the order of the table, each with its tone', () => {
    const chart = attemptsChart(TWO_DAYS, 'day');
    expect(chart.title).toBe('Intentos por resultado');
    expect(chart.labels).toEqual(['1/10', '2/10']);
    expect(chart.series.map((series) => [series.label, series.tone, series.values])).toEqual([
      ['Aprobado', 'passed', [1, 20]],
      ['No pasó las pruebas', 'failed', [2, 5]],
      ['No compiló', 'compile', [0, 3]],
      ['Error al ejecutar', 'runtime', [0, 1]],
      ['Se pasó de tiempo', 'timeout', [0, 1]],
    ]);
  });

  it('draws the students who ran as a single series', () => {
    expect(studentsChart(TWO_DAYS, 'day')).toEqual({
      title: 'Alumnos que ejecutaron',
      labels: ['1/10', '2/10'],
      series: [{ label: 'Alumnos que ejecutaron', tone: 'neutral', values: [1, 3] }],
    });
  });

  it('sums the attempts and names the busiest interval', () => {
    // 1 + 2 = 3 the first one; 20 + 5 + 3 + 1 + 1 = 30 the second; 33 in all
    expect(attemptsSummary(TWO_DAYS, { granularity: 'day', to: '2026-10-02' })).toBe(
      'En el período hubo 33 intentos; el día con más fue el 2/10, con 30.',
    );
    expect(attemptsSummary(TWO_DAYS, { granularity: 'week', to: '2026-10-02' })).toBe(
      'En el período hubo 33 intentos; la semana con más fue la del 2/10, con 30.',
    );
    expect(
      attemptsSummary(seriesOf([pointFactory.build()]), { granularity: 'day', to: '2026-10-01' }),
    ).toBe('En el período no hubo intentos.');
  });

  it('names no interval as the busiest when several share the maximum', () => {
    const passed = (start: string, count: number) =>
      pointFactory.build({
        start,
        attempts: { passed: count, failed: 0, compileError: 0, runtimeError: 0, timeout: 0 },
      });
    const tied = seriesOf([
      passed('2026-10-01', 4),
      passed('2026-10-02', 1),
      passed('2026-10-03', 4),
    ]);
    expect(attemptsSummary(tied, { granularity: 'day', to: '2026-10-03' })).toBe(
      'En el período hubo 9 intentos; el máximo, 4, se repitió en 2 días.',
    );
  });

  it('takes the students of the whole period from the totals, not from the sum', () => {
    expect(studentsSummary(TWO_DAYS, 3, { granularity: 'day', to: '2026-10-02' })).toBe(
      'En el período ejecutaron 3 alumnos; el día con más fue el 2/10, con 3.',
    );
    expect(studentsSummary(TWO_DAYS, 1, { granularity: 'month', to: '2026-10-02' })).toBe(
      'En el período ejecutó 1 alumno; el mes con más fue octubre de 2026, del 2/10 al 2/10, con 3.',
    );
    expect(
      studentsSummary(seriesOf([pointFactory.build()]), 0, {
        granularity: 'day',
        to: '2026-10-01',
      }),
    ).toBe('En el período nadie ejecutó código.');
  });
});
