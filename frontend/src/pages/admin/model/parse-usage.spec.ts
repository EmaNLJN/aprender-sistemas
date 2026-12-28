import { describe, expect, it } from 'vitest';
import { parseCurriculumStats, parseOverview, parseQueue, parseRunsPage } from './parse-usage';
import {
  curriculumFactory,
  exerciseFactory,
  intervalFactory,
  overviewFactory,
  pointFactory,
  queueFactory,
  runFactory,
  runsBody,
  statsBody,
  workshopFactory,
  worldFactory,
} from './usage.factory';

const META = statsBody(null).meta;

describe('the overview', () => {
  it('reads the account rows, the totals, the series and the period as they came', () => {
    const overview = parseOverview(
      statsBody(
        overviewFactory.build({
          resetStudents: 1,
          totals: intervalFactory.build({
            firstSolves: { server: 3, imported: 1 },
            studentsWhoRan: 4,
          }),
          series: [
            pointFactory.build({ start: '2026-10-01' }),
            pointFactory.build({ start: '2026-10-02', importedAttempts: 2 }),
          ],
        }),
      ),
    );
    expect(overview?.period).toEqual({
      from: '2026-10-01',
      to: '2026-10-07',
      granularity: 'day',
      timezone: 'America/Argentina/Buenos_Aires',
    });
    expect(overview?.generatedAt).toBe('2026-10-07T15:00:00.000Z');
    expect(overview?.data.accounts).toHaveLength(6);
    expect(overview?.data.resetStudents).toBe(1);
    expect(overview?.data.totals.firstSolves).toEqual({ server: 3, imported: 1 });
    expect(overview?.data.totals.studentsWhoRan).toBe(4);
    expect(overview?.data.series.map((point) => [point.start, point.importedAttempts])).toEqual([
      ['2026-10-01', 0],
      ['2026-10-02', 2],
    ]);
  });

  it('rejects a point of the series that lacks its counts', () => {
    const body: unknown = {
      data: { ...overviewFactory.build(), series: [{ start: '2026-10-01' }] },
      meta: META,
    };
    expect(parseOverview(body)).toBeNull();
  });

  it('rejects a role that the contract does not have', () => {
    const body = statsBody(
      overviewFactory.build({ accounts: [{ role: 'teacher', status: 'active', count: 1 }] }),
    );
    expect(parseOverview(body)).toBeNull();
  });
});

describe('the exercises and the rest of the content', () => {
  it('reads every table and keeps the null medians and levels', () => {
    const stats = parseCurriculumStats(
      statsBody(
        curriculumFactory.build({
          catalogs: [
            {
              catalog: 'lab',
              language: 'rust',
              level: null,
              activeExercises: 100,
              studentsStarted: 3,
              studentsSolved: 2,
              solvedMedian: 1.5,
            },
          ],
          exercises: [
            exerciseFactory.build({
              retired: true,
              attemptsMedian: { solved: 2, unsolved: null },
              prediction: {
                answered: 6,
                correct: 4,
                options: [
                  { option: 0, students: 4 },
                  { option: 2, students: 2 },
                ],
              },
              tests: [{ testKey: 't1', verdicts: 8, fail: 4, missing: 1 }],
            }),
          ],
          worlds: [worldFactory.build()],
          workshops: [workshopFactory.build({ stepsMarkedMedian: 0.5 })],
          route: {
            marks: [{ kind: 'milestone', itemKey: 'rust-memory', students: 2 }],
            quiz: [
              { stepId: 'rust-first-session', answered: 5, options: [{ option: 1, students: 5 }] },
            ],
          },
        }),
      ),
    );
    expect(stats?.data.catalogs[0]?.solvedMedian).toBe(1.5);
    const exercise = stats?.data.exercises[0];
    expect(exercise?.retired).toBe(true);
    expect(exercise?.attemptsMedian).toEqual({ solved: 2, unsolved: null });
    expect(exercise?.prediction).toEqual({
      answered: 6,
      correct: 4,
      options: [
        { option: 0, students: 4 },
        { option: 2, students: 2 },
      ],
    });
    expect(exercise?.tests).toEqual([{ testKey: 't1', verdicts: 8, fail: 4, missing: 1 }]);
    expect(stats?.data.worlds[0]?.level).toBe('beginner');
    expect(stats?.data.workshops[0]?.stepsMarkedMedian).toBe(0.5);
    expect(stats?.data.workshops[0]?.objectivesObservedMedian).toBeNull();
    expect(stats?.data.route.marks).toEqual([
      { kind: 'milestone', itemKey: 'rust-memory', students: 2 },
    ]);
    expect(stats?.data.route.quiz[0]?.stepId).toBe('rust-first-session');
  });

  it('rejects a mark of a kind the route does not have', () => {
    const body = statsBody(
      curriculumFactory.build({
        route: { marks: [{ kind: 'note', itemKey: 'x', students: 1 }], quiz: [] },
      }),
    );
    expect(parseCurriculumStats(body)).toBeNull();
  });
});

describe('the queue and the runs', () => {
  it('reads the queue with an empty oldest wait and empty percentiles', () => {
    expect(parseQueue(queueFactory.build())).toEqual({
      now: { queued: 0, running: 0, oldestQueuedSeconds: null, maxWaiting: 32, slots: 4 },
      lastDay: {
        finished: 0,
        waitMs: { p50: null, p95: null },
        durationMs: { p50: null, p95: null },
        infraErrors: [],
      },
      generatedAt: '2026-10-07T15:00:00.000Z',
    });
  });

  it('reads a page of runs with its cursor and its retention', () => {
    const page = parseRunsPage(
      runsBody(
        [runFactory.build({ status: 'infra_error', reason: 'executor_busy' })],
        '019a0000-0000-7000-8000-000000000002',
      ),
    );
    expect(page?.nextCursor).toBe('019a0000-0000-7000-8000-000000000002');
    expect(page?.retentionDays).toBe(14);
    expect(page?.runs[0]?.status).toBe('infra_error');
    expect(page?.runs[0]?.reason).toBe('executor_busy');
    expect(page?.runs[0]?.account).toEqual({ id: 5, name: 'Caro Díaz' });
  });

  it('rejects a run whose state is not one of B2, and a body that is not an object', () => {
    expect(parseRunsPage(runsBody([runFactory.build({ status: 'lost' })]))).toBeNull();
    expect(parseRunsPage('<html>')).toBeNull();
    expect(parseOverview(null)).toBeNull();
  });
});
