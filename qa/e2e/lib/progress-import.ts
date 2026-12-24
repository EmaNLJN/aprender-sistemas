import type { ImportedRows } from '../fixtures/account-progress';
import type { ApiDouble, ApiReply } from '../fixtures/api-double';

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

// The rows an import leaves in the account (http.md §5).
function rowsOf(copy: ImportedCopy): ImportedRows {
  const marks = [
    ['favorite', copy.favorites],
    ['milestone', copy.milestones],
    ['step', copy.completed],
  ] as const;
  const records = Object.entries(copy.lab?.records ?? {});
  return {
    exercises: records.map(([exerciseId, record]) => exerciseRow(exerciseId, record)),
    drafts: records.flatMap(([exerciseId, record]) =>
      record.draft === undefined
        ? []
        : [{ exerciseId, code: record.draft, starterHash: null, at: null }],
    ),
    'route.marks': marks.flatMap(([kind, itemKeys]) =>
      (itemKeys ?? []).map((itemKey) => ({ kind, itemKey, marked: true, at: null })),
    ),
    'route.quiz': Object.entries(copy.quizAnswers ?? {}).map(([stepId, answer]) => ({
      stepId,
      answer,
      at: null,
    })),
    'route.notes': Object.entries(copy.notes ?? {}).flatMap(([language, fields]) =>
      Object.entries(fields)
        .filter(([, body]) => body !== '')
        .map(([field, body]) => ({ language, field, body, at: null })),
    ),
  };
}

// The account takes the copy of this file: the import answers 201 (200 when it is repeated) and
// leaves its rows in the account.
export function serveImportOf(api: ApiDouble, fileText: string): void {
  const rows = rowsOf(JSON.parse(fileText) as ImportedCopy);
  let imports = 0;
  api.on('POST /api/progress/import', () => {
    imports += 1;
    api.progressOf(api.account!.id).take(rows);
    return { ...IMPORTED_REPLY, status: imports === 1 ? 201 : 200 };
  });
}
