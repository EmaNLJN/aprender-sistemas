import { describe, expect, it } from 'vitest';
import type { ImportQuestion, ImportReport } from '../../../features/progress-sync';
import { BOOTED_STATE } from '../ui/progress-sync.fixture';
import { IDLE, importViewOf, outcomeOf, selectOpenQuestion } from './import-question-view';

const OFFER: ImportQuestion = {
  source: 'storage',
  summary: { solvedCount: 9, lastResultAt: '2026-10-04T00:22:37.290Z' },
  stage: 'offer',
};
const CONFIRM: ImportQuestion = { ...OFFER, stage: 'confirm' };
const REPORT: ImportReport = {
  written: { exercises: 11 },
  omitted: [],
  replaced: [],
  conflicts: [],
};
const UNREACHABLE = 'No se pudo importar: el taller no responde. Probá de nuevo más tarde.';

describe('selectOpenQuestion', () => {
  it('hides the question until the boot of the progress client ends', () => {
    expect(selectOpenQuestion({ ...BOOTED_STATE, status: null, importQuestion: OFFER })).toBeNull();
    expect(selectOpenQuestion({ ...BOOTED_STATE, importQuestion: OFFER })).toBe(OFFER);
  });
});

const SENDING = { kind: 'sending', declined: false, dismissed: false, before: null } as const;

describe('importViewOf', () => {
  it('shows nothing without a question nor an answer', () => {
    expect(importViewOf(null, IDLE, null)).toEqual({ kind: 'hidden' });
  });

  it('shows the open question', () => {
    expect(importViewOf(OFFER, IDLE, null)).toEqual({ kind: 'question', question: OFFER });
  });

  it('keeps waiting while the first question is still open after the yes', () => {
    expect(importViewOf(OFFER, SENDING, null)).toEqual({ kind: 'sending' });
  });

  it('asks again while sending when the server wants a confirmation', () => {
    expect(importViewOf(CONFIRM, SENDING, null)).toEqual({
      kind: 'question',
      question: CONFIRM,
    });
  });

  it('shows nothing while the engine winds down an import that was declined', () => {
    expect(importViewOf(null, { ...SENDING, declined: true }, null)).toEqual({ kind: 'hidden' });
  });

  it('shows the outcome once the question is closed', () => {
    const outcome = { kind: 'report', report: REPORT } as const;
    const done = { kind: 'done', outcome, quiet: false } as const;
    expect(importViewOf(null, done, null)).toEqual(done);
  });
});

describe('importViewOf while the import runs', () => {
  it('shows the report as soon as there is a new one, with the question still open', () => {
    expect(importViewOf(OFFER, SENDING, REPORT)).toEqual({
      kind: 'done',
      outcome: { kind: 'report', report: REPORT },
      quiet: false,
    });
  });

  it('does not take the report from before for the new one', () => {
    expect(importViewOf(OFFER, { ...SENDING, before: REPORT }, REPORT)).toEqual({
      kind: 'sending',
    });
  });

  it('stays out of the way once the person left, until the report or a confirmation', () => {
    const left = { ...SENDING, dismissed: true };
    expect(importViewOf(OFFER, left, null)).toEqual({ kind: 'hidden' });
    expect(importViewOf(CONFIRM, left, null)).toEqual({ kind: 'question', question: CONFIRM });
    expect(importViewOf(null, left, REPORT)).toMatchObject({ kind: 'done', quiet: true });
  });

  it('does not ask again once the result was closed with the question still open', () => {
    const closed = { kind: 'closed' } as const;
    expect(importViewOf(OFFER, closed, REPORT)).toEqual({ kind: 'hidden' });
    expect(importViewOf(CONFIRM, closed, REPORT)).toEqual({ kind: 'question', question: CONFIRM });
  });
});

describe('outcomeOf', () => {
  it('is the report when the import left a new one', () => {
    expect(outcomeOf(null, { lastImport: REPORT, importNotice: 'otro' }, 'respaldo')).toEqual({
      kind: 'report',
      report: REPORT,
    });
  });

  it('is the notice when the report is the one from before', () => {
    expect(
      outcomeOf(REPORT, { lastImport: REPORT, importNotice: UNREACHABLE }, 'respaldo'),
    ).toEqual({
      kind: 'failure',
      notice: UNREACHABLE,
    });
  });

  it('falls back when there is no notice', () => {
    expect(outcomeOf(null, { lastImport: null, importNotice: null }, 'respaldo')).toEqual({
      kind: 'failure',
      notice: 'respaldo',
    });
  });
});
