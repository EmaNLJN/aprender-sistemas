import { describe, expect, it } from 'vitest';
import curriculum from '../../../../../build/curriculum.json';
import { COPY_FORMAT, copyOf, readingOf, usableCopy } from './content-copy';
import type { ContentReading } from './content-source';
import { PORTION_NAMES, type PortionName } from './portions';

const VERSION = '4555e8500e6ef5bd38cdaf46010d3f14';
const CONFIRMED_AT = '2026-10-07T18:00:00.000Z';

function realPortion(name: PortionName): unknown {
  const [group = '', slice] = name.split('.');
  const value = (curriculum as Record<string, unknown>)[group];
  return slice === undefined ? value : (value as Record<string, unknown>)[slice];
}

function storedRecord(): Record<string, unknown> {
  return {
    format: 2,
    version: VERSION,
    confirmedAt: CONFIRMED_AT,
    portions: Object.fromEntries(
      PORTION_NAMES.map((name) => [name, { etag: `"${name}"`, data: realPortion(name) }]),
    ),
  };
}

describe('usableCopy', () => {
  it('accepts a record of the current format with the 19 portions in their shape', () => {
    const copy = usableCopy(storedRecord());
    expect(copy?.version).toBe(VERSION);
    expect(copy?.confirmedAt).toBe(CONFIRMED_AT);
    expect(copy?.portions['guide']).toEqual({ etag: '"guide"', data: realPortion('guide') });
  });

  it('ignores an extra portion, so an optional one does not invalidate older copies', () => {
    const record = storedRecord();
    (record.portions as Record<string, unknown>)['harness'] = { etag: '"h"', data: {} };
    expect(usableCopy(record)).not.toBeNull();
    expect(Object.keys(usableCopy(record)?.portions ?? {})).toHaveLength(19);
  });

  it.each([
    ['a later format', { format: 3 }],
    ['no version', { version: 7 }],
    ['no date', { confirmedAt: null }],
    ['a date that is not one', { confirmedAt: 'ayer' }],
    ['no portions', { portions: [] }],
  ])('rejects a record with %s', (_case, change) => {
    expect(usableCopy({ ...storedRecord(), ...change })).toBeNull();
  });

  it('rejects a record that lacks a portion, has a portion without its ETag or of another shape', () => {
    const withoutGuide = storedRecord();
    delete (withoutGuide.portions as Record<string, unknown>)['guide'];
    const withoutEtag = storedRecord();
    (withoutEtag.portions as Record<string, unknown>)['lab.go'] = { data: realPortion('lab.go') };
    const malformed = storedRecord();
    (malformed.portions as Record<string, unknown>)['quests.rust'] = { etag: '"q"', data: {} };
    expect(usableCopy(withoutGuide)).toBeNull();
    expect(usableCopy(withoutEtag)).toBeNull();
    expect(usableCopy(malformed)).toBeNull();
    expect(usableCopy(null)).toBeNull();
  });
});

describe('the format of the copy', () => {
  it('a copy of the previous format is not usable', () => {
    expect(COPY_FORMAT).toBe(2);
    expect(usableCopy({ ...storedRecord(), format: 1 })).toBeNull();
  });
});

describe('copyOf and readingOf', () => {
  it('keep the version, the date, each ETag and the very same data', () => {
    const reading: ContentReading = {
      version: VERSION,
      origin: 'server',
      confirmedAt: CONFIRMED_AT,
      copyMark: null,
      replacedOtherFormat: false,
      portions: PORTION_NAMES.map((name) => ({
        name,
        version: VERSION,
        etag: `W/"${name}"`,
        data: realPortion(name),
      })),
    };
    const copy = copyOf(reading);
    expect(copy.format).toBe(COPY_FORMAT);
    expect(copy.portions['atlas.go']).toEqual({
      etag: 'W/"atlas.go"',
      data: realPortion('atlas.go'),
    });
    const back = readingOf(copy, 'offline-copy', CONFIRMED_AT, 'mark-1');
    expect(back.copyMark).toBe('mark-1');
    expect(back.origin).toBe('offline-copy');
    expect(back.portions.map((portion) => portion.name)).toEqual([...PORTION_NAMES]);
    expect(back.portions.find((portion) => portion.name === 'lab.rust')?.data).toBe(
      realPortion('lab.rust'),
    );
    expect(back.portions.every((portion) => portion.version === VERSION)).toBe(true);
  });
});
