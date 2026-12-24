import type { ApiReply } from '../fixtures/api-double';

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
