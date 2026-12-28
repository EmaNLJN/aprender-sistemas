import { describe, expect, it } from 'vitest';
import { parseStudentDetail, parseStudentRow } from './parse-usage';
import {
  exerciseRowFactory,
  statsBody,
  studentDetailFactory,
  studentRowFactory,
} from './usage.factory';

describe('a student of the list', () => {
  it('reads the row of the contract, with a null activity for whoever never practiced', () => {
    expect(
      parseStudentRow(
        studentRowFactory.build({
          id: 3,
          name: 'Ana Pérez',
          email: 'ana@stats.test',
          solved: { server: 1, imported: 0 },
          attempts: { lastWeek: 0, lastMonth: 3 },
          lastAttemptAt: '2026-10-06T02:30:00.000Z',
        }),
      ),
    ).toEqual({
      id: 3,
      name: 'Ana Pérez',
      email: 'ana@stats.test',
      role: 'student',
      status: 'active',
      lastActivityAt: null,
      solved: { server: 1, imported: 0 },
      attempts: { lastWeek: 0, lastMonth: 3 },
      lastAttemptAt: '2026-10-06T02:30:00.000Z',
    });
  });

  it('rejects a status outside the contract', () => {
    expect(parseStudentRow(studentRowFactory.build({ status: 'banned' }))).toBeNull();
  });
});

describe('the detail of an account', () => {
  it('reads the account, its progress, its activity, its quota and its grid', () => {
    const detail = parseStudentDetail(
      statsBody(
        studentDetailFactory.build({
          progress: { epoch: 3, resetAt: '2026-10-03T15:00:00.000Z', lastActivityAt: null },
          activity: [{ start: '2026-10-01', attempts: 2 }],
          quota: { sandboxMs: 90000 },
          exercises: [
            exerciseRowFactory.build({
              state: 'attempted',
              attemptCount: 2,
              lastOutcome: 'failed',
              predictionAnswered: true,
              confidence: 'again',
            }),
          ],
        }),
      ),
    );
    expect(detail?.data.account).toMatchObject({ id: 12, name: 'Ana Pérez', role: 'student' });
    expect(detail?.data.progress).toEqual({
      epoch: 3,
      resetAt: '2026-10-03T15:00:00.000Z',
      lastActivityAt: null,
    });
    expect(detail?.data.activity).toEqual([{ start: '2026-10-01', attempts: 2 }]);
    expect(detail?.data.quota.sandboxMs).toBe(90000);
    expect(detail?.data.quota.limits).toEqual({
      active: 1,
      perMinute: 10,
      perDay: 300,
      sandboxMinutes: 30,
    });
    expect(detail?.data.exercises[0]).toMatchObject({
      state: 'attempted',
      attemptCount: 2,
      lastOutcome: 'failed',
      predictionAnswered: true,
      predictionCorrect: false,
      confidence: 'again',
    });
  });

  it('drops what the contract does not have, such as an answer of the account', () => {
    const body = statsBody(studentDetailFactory.build({ exercises: [exerciseRowFactory.build()] }));
    const withAnswer: unknown = {
      ...body,
      data: { ...body.data, exercises: [{ ...body.data.exercises[0], predictionAnswer: 2 }] },
    };
    const row = parseStudentDetail(withAnswer)?.data.exercises[0];
    expect(row).toBeDefined();
    expect(Object.keys(row ?? {})).not.toContain('predictionAnswer');
  });

  it('rejects a confidence outside the contract', () => {
    const body = statsBody(
      studentDetailFactory.build({ exercises: [exerciseRowFactory.build({ confidence: 'sure' })] }),
    );
    expect(parseStudentDetail(body)).toBeNull();
  });
});
