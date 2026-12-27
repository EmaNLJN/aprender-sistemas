import { describe, expect, it } from 'vitest';
import curriculum from '../../../../../build/curriculum.json';
import { COPY_FORMAT, usableCopy } from './content-copy';
import { harnessOf, harnessToCarry, withHarness, type CopiedHarness } from './harness-copy';
import { PORTION_NAMES, type PortionName } from './portions';

const HARNESS: CopiedHarness = {
  etag: '"0f1e2d3c4b5a69788796a5b4c3d2e1f0"',
  data: { rust: '{{code}}\n', go: 'package main\n\n{{code}}\n' },
};

function realPortion(name: PortionName): unknown {
  const [group = '', slice] = name.split('.');
  const value = (curriculum as Record<string, unknown>)[group];
  return slice === undefined ? value : (value as Record<string, unknown>)[slice];
}

function usableRecord(extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    format: COPY_FORMAT,
    version: 'a'.repeat(32),
    confirmedAt: '2026-10-07T18:00:00.000Z',
    portions: {
      ...Object.fromEntries(
        PORTION_NAMES.map((name) => [name, { etag: `"${name}"`, data: realPortion(name) }]),
      ),
      ...extra,
    },
  };
}

describe('the template as an optional portion of the copy (A4 FR-029, A4-13)', () => {
  it('reads the template of a usable copy', () => {
    expect(harnessOf(usableRecord({ harness: HARNESS }))).toEqual(HARNESS);
  });

  it.for([
    ['no copy', null],
    [
      'a copy of another format',
      { ...usableRecord({ harness: HARNESS }), format: COPY_FORMAT + 1 },
    ],
    ['a copy without the template', usableRecord()],
    ['a template without its ETag', usableRecord({ harness: { data: HARNESS.data } })],
    [
      'a template with one language',
      usableRecord({ harness: { etag: '"x"', data: { rust: 'a' } } }),
    ],
  ] as const)('gives null for %s', ([, record]) => {
    expect(harnessOf(record)).toBeNull();
  });

  it('adds the template without touching the content portions, and A3 keeps reading the copy', () => {
    const copy = usableCopy(usableRecord());
    if (copy === null) throw new Error('the record of the spec is not a usable copy');

    const withTemplate = withHarness(copy, HARNESS);

    expect(harnessOf(withTemplate)).toEqual(HARNESS);
    expect(usableCopy(withTemplate)).toEqual(copy);
  });

  it('carries the template of the previous record without validating its content portions again', () => {
    const light = { format: COPY_FORMAT, version: 'a'.repeat(32), portions: { harness: HARNESS } };

    expect(harnessToCarry(light)).toEqual(HARNESS);
    expect(harnessToCarry({ ...light, format: COPY_FORMAT + 1 })).toBeNull();
    expect(harnessOf(light)).toBeNull();
  });

  it('leaves the copy as it was without a template', () => {
    const copy = usableCopy(usableRecord());
    if (copy === null) throw new Error('the record of the spec is not a usable copy');

    expect(withHarness(copy, null)).toBe(copy);
  });
});
