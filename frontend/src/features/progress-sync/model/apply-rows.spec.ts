import { describe, expect, it } from 'vitest';
import { applyRows, pendingClocks } from './apply-rows';
import type { Operation } from './operations';
import { blankSnapshot, progressContext } from './progress-context.fixture';
import { areasWith, exerciseRowFactory } from './server-rows.factory';

const T1 = '2026-10-05T12:00:00.000Z';
const T2 = '2026-10-05T12:00:01.000Z';
const nothingPending = pendingClocks([], 0);

describe('applyRows', () => {
  it('writes an exercise row into the lab record, with dates in milliseconds', () => {
    const areas = areasWith({
      exercises: [
        exerciseRowFactory.build({
          prediction: { answer: 2, at: T1 },
          predictionCorrect: { value: true, at: T1 },
          hintsRevealed: 3,
          reflection: { text: 'Segunda idea', at: T1 },
          review: {
            confidence: 'confident',
            reviewedAt: T1,
            reviewDueAt: T2,
            at: T1,
          },
          solvedAt: T1,
        }),
      ],
      drafts: [
        {
          exerciseId: 'rust-01',
          code: 'fn b() {}',
          starterHash: null,
          at: T1,
          revision: 1,
        },
      ],
    });
    const next = applyRows(blankSnapshot(), areas, nothingPending, progressContext);
    expect(next.lab.records['rust-01']).toEqual({
      predictionCorrect: true,
      assisted: false,
      solutionSeen: false,
      prediction: 2,
      hints: 3,
      reflection: 'Segunda idea',
      confidence: 'confident',
      reviewedAt: Date.parse(T1),
      reviewAt: Date.parse(T2),
      solvedAt: Date.parse(T1),
      draft: 'fn b() {}',
    });
  });

  it('keeps a pending local change unless the row is newer (merge-rules.md §3)', () => {
    const snapshot = blankSnapshot();
    snapshot.lab.records['rust-01'] = { reflection: 'local' };
    const pending = (at: string): Operation[] => [
      {
        id: 'a',
        at,
        type: 'exercise.reflection',
        exerciseId: 'rust-01',
        text: 'local',
      },
    ];
    const areas = areasWith({
      exercises: [exerciseRowFactory.build({ reflection: { text: 'remota', at: T1 } })],
    });
    const kept = applyRows(snapshot, areas, pendingClocks(pending(T2), 0), progressContext);
    const replaced = applyRows(
      snapshot,
      areas,
      pendingClocks(pending('2026-10-05T11:59:59.000Z'), 0),
      progressContext,
    );
    expect(kept.lab.records['rust-01'].reflection).toBe('local');
    expect(replaced.lab.records['rust-01'].reflection).toBe('remota');
  });

  it.each([
    { device: 'behind', sealedAt: '2026-10-05T11:00:01.000Z', offsetMs: 3_600_000 },
    { device: 'ahead', sealedAt: '2026-10-05T13:00:01.000Z', offsetMs: -3_600_000 },
  ])(
    'brings a pending clock to the server clock before comparing, with a device $device (FR-002)',
    ({ sealedAt, offsetMs }) => {
      const snapshot = blankSnapshot();
      snapshot.lab.records['rust-01'] = { reflection: 'local' };
      const pending: Operation[] = [
        {
          id: 'a',
          at: sealedAt,
          type: 'exercise.reflection',
          exerciseId: 'rust-01',
          text: 'local',
        },
      ];
      const rowAt = (at: string) =>
        areasWith({
          exercises: [exerciseRowFactory.build({ reflection: { text: 'remota', at } })],
        });
      const clocks = pendingClocks(pending, offsetMs);
      const older = applyRows(snapshot, rowAt(T1), clocks, progressContext);
      const newer = applyRows(snapshot, rowAt('2026-10-05T12:00:02.000Z'), clocks, progressContext);
      expect(older.lab.records['rust-01'].reflection).toBe('local');
      expect(newer.lab.records['rust-01'].reflection).toBe('remota');
    },
  );

  it('deletes nothing for an absent row, so an empty photo keeps the local state (FR-011)', () => {
    const snapshot = blankSnapshot();
    snapshot.route.completed = ['rust-1-1'];
    snapshot.lab.records['rust-01'] = {
      reflection: 'mía',
      result: { success: true },
    };
    expect(applyRows(snapshot, areasWith({}), nothingPending, progressContext)).toEqual(snapshot);
  });

  it('removes a mark on a tombstone and adds it on a newer mark', () => {
    const snapshot = blankSnapshot();
    snapshot.route.completed = ['rust-1-1'];
    const areas = areasWith({
      route: {
        marks: [
          {
            kind: 'step',
            itemKey: 'rust-1-1',
            marked: false,
            at: T1,
            revision: 2,
          },
          {
            kind: 'favorite',
            itemKey: 'book',
            marked: true,
            at: T1,
            revision: 2,
          },
        ],
        quiz: [{ stepId: 'rust-1-2', answer: 1, at: T1, revision: 2 }],
        notes: [
          {
            language: 'go',
            field: 'next',
            body: 'Seguir',
            at: T1,
            revision: 2,
          },
        ],
      },
    });
    const next = applyRows(snapshot, areas, nothingPending, progressContext);
    expect(next.route.completed).toEqual([]);
    expect(next.route.favorites).toEqual(['book']);
    expect(next.route.quizAnswers).toEqual({ 'rust-1-2': 1 });
    expect(next.route.notes.go.next).toBe('Seguir');
  });

  it('skips rows the published content does not know (risk 7 of A3)', () => {
    const areas = areasWith({
      exercises: [
        exerciseRowFactory.build({
          exerciseId: 'rust-999',
          reflection: { text: 'x', at: T1 },
        }),
      ],
      route: {
        marks: [
          {
            kind: 'step',
            itemKey: 'retired',
            marked: true,
            at: T1,
            revision: 1,
          },
        ],
        quiz: [],
        notes: [],
      },
      workshops: {
        progress: [],
        objectives: [],
        steps: [
          {
            workshopId: 'ws-cache',
            language: 'rust',
            stepKey: 'e9',
            marked: true,
            at: T1,
            revision: 1,
          },
        ],
      },
    });
    expect(applyRows(blankSnapshot(), areas, nothingPending, progressContext)).toEqual(
      blankSnapshot(),
    );
  });

  it('turns step keys into positions and combines the only-growing workshop flags', () => {
    const areas = areasWith({
      workshops: {
        progress: [
          {
            workshopId: 'ws-cache',
            language: 'rust',
            codeSealed: true,
            predictionCorrect: { value: true, at: null },
            answer: { value: 0, at: T1 },
            note: { text: 'Nota B', at: T1 },
            revision: 3,
          },
        ],
        objectives: [
          {
            workshopId: 'ws-cache',
            language: 'rust',
            objectiveKey: 'miss',
            observedAt: T1,
            revision: 3,
          },
        ],
        steps: [
          {
            workshopId: 'ws-cache',
            language: 'rust',
            stepKey: 'e2',
            marked: true,
            at: T1,
            revision: 3,
          },
        ],
      },
    });
    const next = applyRows(blankSnapshot(), areas, nothingPending, progressContext);
    expect(next.systems.records['rust:ws-cache']).toEqual({
      observed: ['miss'],
      code: true,
      predicted: true,
      answer: 0,
      steps: [1],
      note: 'Nota B',
    });
  });

  it('applies the preferences and the checkpoints, with OR on passed', () => {
    const snapshot = blankSnapshot();
    snapshot.campaign.checkpoints['rust-world-1'] = {
      passed: true,
      lastAnswer: 2,
    };
    const areas = areasWith({
      campaign: {
        seals: [
          {
            exerciseId: 'rust-02',
            code: false,
            prediction: true,
            assisted: false,
            revision: 1,
          },
        ],
        checkpoints: [
          {
            worldId: 'rust-world-1',
            passed: false,
            passedAt: null,
            lastAnswer: { value: 0, at: T1 },
            revision: 1,
          },
        ],
      },
      preferences: {
        routeLanguage: { value: 'go', at: T1 },
        focusMinutes: { value: 15, at: T1 },
        labSelected: { rust: { value: 'rust-02', at: T1 }, go: null },
        revision: 1,
      },
    });
    const next = applyRows(snapshot, areas, nothingPending, progressContext);
    expect(next.campaign.checkpoints['rust-world-1']).toEqual({
      passed: true,
      lastAnswer: 0,
    });
    expect(next.campaign.seals['rust-02']).toEqual({
      code: false,
      prediction: true,
      assisted: false,
    });
    expect([next.route.language, next.route.minutes, next.lab.selected.rust]).toEqual([
      'go',
      15,
      'rust-02',
    ]);
  });
});

// The stores derive the code seals from `record.result`, which does not travel: elsewhere only the
// proof of the server says that the exercise passed.
describe('the seals an exercise row with a proof gives back', () => {
  const proof = { attemptId: 7, at: T1, state: 'current' as const, tests: [] };
  const rowsWith = (row: Parameters<typeof exerciseRowFactory.build>[0]) =>
    applyRows(
      blankSnapshot(),
      areasWith({ exercises: [exerciseRowFactory.build(row)] }),
      nothingPending,
      progressContext,
    );

  it('seals the code of its campaign mission and of the workshop built on it', () => {
    const next = rowsWith({
      proof,
      predictionCorrect: { value: true, at: T1 },
      solutionSeen: true,
    });

    expect(next.campaign.seals['rust-01']).toEqual({
      code: true,
      prediction: true,
      assisted: true,
    });
    expect(next.systems.records['rust:ws-cache']).toMatchObject({ code: true, predicted: false });
  });

  it('adds nothing for a solved date alone, which may come from a v1 without evidence', () => {
    const next = rowsWith({ solvedAt: T1, proof: null });

    expect(next.campaign.seals).toEqual({});
    expect(next.systems.records).toEqual({});
  });

  it('never takes a seal away', () => {
    const snapshot = blankSnapshot();
    snapshot.campaign.seals['rust-01'] = { code: false, prediction: true, assisted: true };
    const next = applyRows(
      snapshot,
      areasWith({ exercises: [exerciseRowFactory.build({ proof })] }),
      nothingPending,
      progressContext,
    );

    expect(next.campaign.seals['rust-01']).toEqual({
      code: true,
      prediction: true,
      assisted: true,
    });
  });
});
