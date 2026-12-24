import type { ApiCall, ApiDouble, ApiReply } from '../fixtures/api-double';
import { EMPTY_AREAS } from './api-contract';

export const IMPORT_REPORT = {
  written: {
    exercises: 11,
    drafts: 11,
    attempts: 11,
    campaignSeals: 9,
    campaignCheckpoints: 1,
    workshops: 1,
    workshopObjectives: 3,
    workshopSteps: 1,
    routeMarks: 4,
    routeQuiz: 1,
    routeNotes: 1,
    preferences: 1,
  },
  omitted: [{ path: 'lab.records.rust-02.reviewAt', reason: 'date_out_of_range' }],
  replaced: [],
  conflicts: [{ path: 'lab.records.rust-06.reflection', reason: 'newer_value_kept' }],
};

export const IMPORTED_REPLY: ApiReply = {
  status: 201,
  json: {
    importId: '6f1c2b9e-4a7d-4c1e-9b2f-0a1b2c3d4e5f',
    epoch: 1,
    revision: 7,
    importedAt: '2026-10-06T12:00:00.123Z',
    report: IMPORT_REPORT,
  },
};

export const NEEDS_CONFIRMATION_MESSAGE =
  'Confirmá que esta copia es tuya antes de combinarla con el progreso de tu cuenta.';

export const NEEDS_CONFIRMATION: ApiReply = {
  status: 409,
  json: { message: NEEDS_CONFIRMATION_MESSAGE, code: 'import_needs_confirmation' },
};

interface ImportedRecord {
  prediction?: number;
  predictionCorrect?: boolean;
  assisted?: boolean;
  solutionSeen?: boolean;
  hints?: number;
  draft?: string;
  reflection?: string;
  customTest?: string;
  confidence?: string;
  reviewedAt?: number;
  reviewAt?: number;
  solvedAt?: number;
  attempts?: number;
}

interface ImportedCopy {
  completed?: string[];
  milestones?: string[];
  favorites?: string[];
  quizAnswers?: Record<string, number>;
  notes?: Record<string, Record<string, string>>;
  lab?: { records: Record<string, ImportedRecord> };
}

const LEGACY = { at: null, revision: 1 };

function instant(time: number | undefined): string | null {
  return time === undefined ? null : new Date(time).toISOString();
}

function legacyText(text: string | undefined) {
  return text === undefined ? null : { text, at: null };
}

function exerciseRow(exerciseId: string, record: ImportedRecord) {
  const reviewed = record.confidence !== undefined || record.reviewAt !== undefined;
  return {
    exerciseId,
    revision: 1,
    prediction: record.prediction === undefined ? null : { answer: record.prediction, at: null },
    predictionCorrect: { value: record.predictionCorrect === true, at: null },
    assisted: record.assisted === true,
    solutionSeen: record.solutionSeen === true,
    hintsRevealed: record.hints ?? null,
    reflection: legacyText(record.reflection),
    customTest: legacyText(record.customTest),
    review: reviewed
      ? {
          confidence: record.confidence ?? null,
          reviewedAt: instant(record.reviewedAt),
          reviewDueAt: instant(record.reviewAt),
          at: null,
        }
      : null,
    solvedAt: instant(record.solvedAt),
    serverSolvedAt: null,
    proof: null,
    lastAttempt: null,
    attemptCount: record.attempts ?? 0,
    legacyAttempts: record.attempts ?? 0,
  };
}

// The rows an import leaves in the account (http.md §5), ordered by their natural key.
function rowsOf(copy: ImportedCopy) {
  const marks = [
    ['favorite', copy.favorites],
    ['milestone', copy.milestones],
    ['step', copy.completed],
  ] as const;
  const records = Object.entries(copy.lab?.records ?? {}).toSorted(([a], [b]) => (a < b ? -1 : 1));
  return {
    ...EMPTY_AREAS,
    exercises: records.map(([exerciseId, record]) => exerciseRow(exerciseId, record)),
    drafts: records.flatMap(([exerciseId, record]) =>
      record.draft === undefined
        ? []
        : [{ exerciseId, code: record.draft, starterHash: null, ...LEGACY }],
    ),
    route: {
      marks: marks.flatMap(([kind, itemKeys]) =>
        [...(itemKeys ?? [])]
          .toSorted()
          .map((itemKey) => ({ kind, itemKey, marked: true, ...LEGACY })),
      ),
      quiz: Object.entries(copy.quizAnswers ?? {})
        .toSorted(([a], [b]) => (a < b ? -1 : 1))
        .map(([stepId, answer]) => ({ stepId, answer, ...LEGACY })),
      notes: Object.entries(copy.notes ?? {}).flatMap(([language, fields]) =>
        Object.entries(fields)
          .filter(([, body]) => body !== '')
          .map(([field, body]) => ({ language, field, body, ...LEGACY })),
      ),
    },
  };
}

interface SentBatch {
  epoch: number;
  sentAt: string;
  knownRevision: number;
  operations: { id: string }[];
}

// The account takes the copy of this file: the import answers 201 (200 when it is repeated) and the
// next read of news brings the rows it left.
export function serveImportOf(api: ApiDouble, fileText: string): void {
  const rows = rowsOf(JSON.parse(fileText) as ImportedCopy);
  let imports = 0;
  let news = false;
  api.on('POST /api/progress/import', () => {
    imports += 1;
    news = true;
    return { ...IMPORTED_REPLY, status: imports === 1 ? 201 : 200 };
  });
  api.on('POST /api/sync', (call: ApiCall) => {
    const sent = call.body as SentBatch;
    const changes = news ? rows : EMPTY_AREAS;
    const moved = news || sent.operations.length > 0;
    news = false;
    return {
      status: 200,
      headers: { 'Cache-Control': 'no-store' },
      json: {
        epoch: sent.epoch,
        revision: sent.knownRevision + (moved ? 1 : 0),
        serverTime: sent.sentAt,
        contentVersion: api.contentVersion,
        results: sent.operations.map((operation) => ({ id: operation.id, status: 'applied' })),
        changes: { full: false, ...changes },
      },
    };
  });
}
