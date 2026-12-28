import { describe, expect, it } from 'vitest';
import {
  activityChart,
  activitySummary,
  helpText,
  predictionText,
  quotaRows,
  resetSentence,
  solvedText,
  visibleRows,
} from './account-usage';
import { parseStudentDetail } from './parse-usage';
import { exerciseRowFactory, statsBody, studentDetailFactory } from './usage.factory';

function rowsOf(states: string[]) {
  const body = statsBody(
    studentDetailFactory.build({
      exercises: states.map((state, index) =>
        exerciseRowFactory.build({ exerciseId: `rust-0${index + 1}`, state }),
      ),
    }),
  );
  return parseStudentDetail(body)?.data.exercises ?? [];
}

describe('the usage of an account', () => {
  it('says how many times it cleared everything', () => {
    expect(resetSentence({ epoch: 1, resetAt: null, lastActivityAt: null })).toBe(
      'Nunca hizo «Borrar todo».',
    );
    expect(
      resetSentence({ epoch: 2, resetAt: '2026-10-03T15:00:00.000Z', lastActivityAt: null }),
    ).toMatch(/^Hizo «Borrar todo» 1 vez; la última, el .+ de octubre de 2026 a las .+\.$/);
    expect(
      resetSentence({ epoch: 3, resetAt: '2026-10-03T15:00:00.000Z', lastActivityAt: null }),
    ).toMatch(/^Hizo «Borrar todo» 2 veces; la última, el /);
  });

  it('says whether it answered and got it right, never what it chose', () => {
    expect(predictionText(false, false)).toBe('No respondió');
    expect(predictionText(true, true)).toBe('Respondió y acertó');
    expect(predictionText(true, false)).toBe('Respondió y no acertó');
  });

  it('shows every exercise or only the unsolved ones', () => {
    const rows = rowsOf(['solved', 'attempted', 'started']);
    expect(visibleRows(rows, 'all').map((row) => row.exerciseId)).toEqual([
      'rust-01',
      'rust-02',
      'rust-03',
    ]);
    expect(visibleRows(rows, 'unsolved').map((row) => row.exerciseId)).toEqual([
      'rust-02',
      'rust-03',
    ]);
  });

  it('puts each quota against its limit, with the sandbox in minutes', () => {
    const detail = parseStudentDetail(
      statsBody(
        studentDetailFactory.build({
          quota: { active: 1, lastMinute: 2, lastDay: 4, sandboxMs: 90000 },
        }),
      ),
    );
    expect(detail && quotaRows(detail.data.quota)).toEqual([
      { label: 'Ejecuciones activas', used: 1, limit: 1, text: '1 de 1' },
      { label: 'Aceptadas en el último minuto', used: 2, limit: 10, text: '2 de 10' },
      { label: 'Aceptadas en las últimas 24 horas', used: 4, limit: 300, text: '4 de 300' },
      { label: 'Minutos de sandbox', used: 1.5, limit: 30, text: '1,5 de 30' },
    ]);
  });

  it('never rounds the sandbox up to its limit nor down to nothing', () => {
    const textOf = (sandboxMs: number) => {
      const detail = parseStudentDetail(
        statsBody(studentDetailFactory.build({ quota: { sandboxMs } })),
      );
      return detail === null ? null : quotaRows(detail.data.quota).at(-1)?.text;
    };
    expect(textOf(0)).toBe('0 de 30');
    expect(textOf(2_999)).toBe('menos de 0,1 de 30');
    expect(textOf(1_798_200)).toBe('29,9 de 30');
    expect(textOf(1_800_000)).toBe('30 de 30');
  });

  it('draws its activity as one series and sums it in the summary', () => {
    const activity = [
      { start: '2026-10-01', attempts: 3 },
      { start: '2026-10-02', attempts: 0 },
    ];
    expect(activityChart(activity, 'day')).toEqual({
      title: 'Actividad',
      labels: ['1/10', '2/10'],
      series: [{ label: 'Intentos', tone: 'neutral', values: [3, 0] }],
    });
    expect(activitySummary(activity, { granularity: 'day', to: '2026-10-02' })).toBe(
      'En el período hubo 3 intentos; el día con más fue el 1/10, con 3.',
    );
    expect(
      activitySummary([{ start: '2026-10-01', attempts: 0 }], {
        granularity: 'day',
        to: '2026-10-01',
      }),
    ).toBe('En el período no hubo intentos.');
  });

  it('writes the help and the solving of a row of the grid', () => {
    const [helped] = rowsOf(['solved']);
    if (helped === undefined) throw new Error('no row');
    expect(helpText({ ...helped, assisted: true, solutionSeen: true, hintsRevealed: 2 })).toBe(
      'Asistido · Vio la solución · 2 pistas',
    );
    expect(helpText(helped)).toBe('—');
    expect(solvedText(helped)).toBe('—');
    expect(
      solvedText({
        ...helped,
        solvedAt: '2026-10-03T15:00:00.000Z',
        serverSolvedAt: '2026-10-03T15:00:00.000Z',
      }),
    ).toMatch(/ · en el servidor$/);
    expect(solvedText({ ...helped, solvedAt: '2026-10-03T15:00:00.000Z' })).toMatch(
      / · importado$/,
    );
  });
});
