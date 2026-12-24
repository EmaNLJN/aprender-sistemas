import { describe, expect, it } from 'vitest';
import { parseSavedLab, sanitizeImport, sanitizeResult } from './lab-state';
import { mergeRecord } from './merge-record';
import type { Exercise } from './types';

const EXERCISE = {
  id: 'rust-01',
  language: 'rust',
  tests: [{ id: 't1' }, { id: 't2' }, { id: 't3' }],
  prediction: { options: [] },
} as unknown as Exercise;

const STORED = {
  code: 'fn energia(celdas: i32) -> i32 { celdas * 7 }',
  success: true,
  stdout: '',
  stderr: '',
  transportError: false,
  tests: [
    { id: 't1', passed: true },
    { id: 't2', passed: true },
    { id: 't3', passed: true },
  ],
  time: 1_759_752_000_000,
  customTest: '',
  customPassed: false,
};

const NINE_KEYS = [
  'code',
  'success',
  'stdout',
  'stderr',
  'transportError',
  'tests',
  'time',
  'customTest',
  'customPassed',
];

describe('sanitizeResult and the attempt of the server (A4 FR-040)', () => {
  it('keeps a positive integer attemptId as the last key', () => {
    const result = sanitizeResult({ ...STORED, attemptId: 1873 }, EXERCISE);

    expect(result.attemptId).toBe(1873);
    expect(Object.keys(result)).toEqual([...NINE_KEYS, 'attemptId']);
  });

  it.for([
    ['zero', 0],
    ['negative', -4],
    ['a fraction', 1.5],
    ['text', '1873'],
    ['null', null],
    ['not a number', Number.NaN],
    ['beyond the safe integers', 2 ** 53],
  ] as const)('drops an attemptId that is %s', ([, attemptId]) => {
    expect(sanitizeResult({ ...STORED, attemptId }, EXERCISE)).not.toHaveProperty('attemptId');
  });

  it('leaves a result of before A4 with its nine keys and its evidence', () => {
    const result = sanitizeResult(STORED, EXERCISE);

    expect(result).toEqual(STORED);
    expect(Object.keys(result)).toEqual(NINE_KEYS);
  });

  it('keeps the attemptId through a reload, an import and a merge between tabs', () => {
    const byId = new Map([[EXERCISE.id, EXERCISE]]);
    const saved: unknown = JSON.parse(
      JSON.stringify({
        version: 1,
        records: { 'rust-01': { result: { ...STORED, attemptId: 1873 } } },
        selected: {},
      }),
    );

    const reloaded = parseSavedLab(saved, byId).state.records['rust-01'];
    const imported = sanitizeImport(saved, byId).records['rust-01'];
    const merged = mergeRecord({}, reloaded, EXERCISE.tests);

    expect((reloaded.result as { attemptId?: number }).attemptId).toBe(1873);
    expect((imported.result as { attemptId?: number }).attemptId).toBe(1873);
    expect((merged.result as { attemptId?: number }).attemptId).toBe(1873);
  });
});
