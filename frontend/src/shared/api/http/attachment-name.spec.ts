import { describe, expect, it } from 'vitest';
import { readAttachmentName } from './attachment-name';

describe('readAttachmentName', () => {
  it('reads the quoted name that the export of the API sends', () => {
    expect(readAttachmentName('attachment; filename="taller-41-20261028.json"')).toBe(
      'taller-41-20261028.json',
    );
  });

  it('reads a name without quotes', () => {
    expect(readAttachmentName('attachment; filename=taller-41-20261028.json')).toBe(
      'taller-41-20261028.json',
    );
  });

  it('gives null without a header, without a name or with only the extended form', () => {
    expect(readAttachmentName(null)).toBeNull();
    expect(readAttachmentName('inline')).toBeNull();
    expect(readAttachmentName("attachment; filename*=UTF-8''taller.json")).toBeNull();
  });

  it('reads the parameter in any case', () => {
    expect(readAttachmentName('attachment; FILENAME="taller.json"')).toBe('taller.json');
    expect(readAttachmentName('attachment; Filename=taller.json')).toBe('taller.json');
  });

  it('ends a name without quotes where the next parameter starts', () => {
    expect(readAttachmentName('attachment; filename=taller.json; size=3')).toBe('taller.json');
  });
});
