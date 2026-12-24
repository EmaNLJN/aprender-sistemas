import { errorBody } from '../lib/api-contract';
import { datedFlag, earliest, lastWrite, type Clocked } from '../lib/merge-rules';

const AREAS = [
  'exercises',
  'drafts',
  'campaign.seals',
  'campaign.checkpoints',
  'workshops.progress',
  'workshops.objectives',
  'workshops.steps',
  'route.marks',
  'route.quiz',
  'route.notes',
] as const;

type Area = (typeof AREAS)[number];

const KEY_FIELDS: Readonly<Record<Area, readonly string[]>> = {
  exercises: ['exerciseId'],
  drafts: ['exerciseId'],
  'campaign.seals': ['exerciseId'],
  'campaign.checkpoints': ['worldId'],
  'workshops.progress': ['language', 'workshopId'],
  'workshops.objectives': ['language', 'workshopId', 'objectiveKey'],
  'workshops.steps': ['language', 'workshopId', 'stepKey'],
  'route.marks': ['kind', 'itemKey'],
  'route.quiz': ['stepId'],
  'route.notes': ['language', 'field'],
};

// The rows of http.md §5: the double only reads the fields its rules merge.
/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any> & { revision: number };

export interface SentOperation {
  id: string;
  at: string;
  type: string;
  [field: string]: any;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export interface SentBatch {
  epoch: number;
  sentAt: string;
  knownRevision?: number;
  knownContentVersion?: string | null;
  operations: SentOperation[];
}

export type ImportedRows = Partial<Record<Area, readonly object[]>>;

function blankExercise(exerciseId: string) {
  return {
    exerciseId,
    prediction: null,
    predictionCorrect: { value: false, at: null },
    assisted: false,
    solutionSeen: false,
    hintsRevealed: null,
    reflection: null,
    customTest: null,
    review: null,
    solvedAt: null,
    serverSolvedAt: null,
    proof: null,
    lastAttempt: null,
    attemptCount: 0,
    legacyAttempts: 0,
  };
}

function blankWorkshop(language: string, workshopId: string) {
  return {
    workshopId,
    language,
    codeSealed: false,
    predictionCorrect: { value: false, at: null },
    answer: null,
    note: null,
  };
}

const PREFERENCE_PATHS: Readonly<Record<string, readonly [string, string?]>> = {
  routeLanguage: ['routeLanguage'],
  focusMinutes: ['focusMinutes'],
  labSelectedRust: ['labSelected', 'rust'],
  labSelectedGo: ['labSelected', 'go'],
};

type ExerciseMerge = (row: Row, operation: SentOperation, current: boolean) => void;

const EXERCISE_MERGES: Readonly<Record<string, ExerciseMerge>> = {
  'exercise.prediction': (row, { answer, correct, at }, current) => {
    row.prediction = lastWrite(row.prediction, { answer, at });
    row.predictionCorrect = datedFlag(row.predictionCorrect, { value: correct && current, at });
  },
  'exercise.assist': (row, { assisted, solutionSeen }) => {
    row.assisted ||= assisted === true;
    row.solutionSeen ||= solutionSeen === true;
  },
  'exercise.hints': (row, { revealed }) => {
    row.hintsRevealed = Math.max(row.hintsRevealed ?? 0, revealed);
  },
  'exercise.reflection': (row, { text, at }) => {
    row.reflection = lastWrite(row.reflection, { text, at });
  },
  'exercise.customTest': (row, { text, at }) => {
    row.customTest = lastWrite(row.customTest, { text, at });
  },
  'exercise.review': (row, { confidence, reviewedAt, reviewDueAt, at }) => {
    row.review = lastWrite(row.review, { confidence, reviewedAt, reviewDueAt, at });
  },
};

// The later write replaces the whole row.
function overwrite(row: Row, incoming: Clocked): void {
  Object.assign(row, lastWrite(row as Row & Clocked, incoming));
}

// What the server keeps of one account: the epoch, the revision and its rows.
export class AccountProgress {
  private epoch = 1;
  private revision = 0;
  private resetAt: string | null = null;
  private rows = new Map<Area, Map<string, Row>>();
  private preferences: Row | null = null;
  private readonly seen = new Map<string, string>();
  private attempts = 0;

  row(area: Area, ...key: string[]): Row | undefined {
    return this.rows.get(area)?.get(key.join('|'));
  }

  // Rows that reach the account without an operation: an import, or what was there before.
  take(imported: ImportedRows): void {
    this.revision += 1;
    for (const area of AREAS) {
      for (const row of imported[area] ?? []) {
        const fields = row as Record<string, string>;
        const key = KEY_FIELDS[area].map((field) => fields[field]).join('|');
        this.tableOf(area).set(key, { ...structuredClone(fields), revision: this.revision });
      }
    }
  }

  // What closing an approved run of B2 leaves in the row of the exercise.
  approve(exerciseId: string, testKeys: readonly string[], at: string): void {
    this.revision += 1;
    this.attempts += 1;
    const tests = testKeys.map((testKey) => ({ testKey, outcome: 'pass' }));
    const attempt = { attemptId: this.attempts, at, tests };
    this.write('exercises', [exerciseId], blankExercise(exerciseId), (row) => {
      row.proof = { ...attempt, state: 'current' };
      row.lastAttempt = { ...attempt, outcome: 'passed', legacy: false };
      row.serverSolvedAt = earliest(row.serverSolvedAt, at);
      row.solvedAt = earliest(row.solvedAt, at);
      row.attemptCount += 1;
    });
  }

  photo(userId: number, contentVersion: string, serverTime: string) {
    return {
      userId,
      epoch: this.epoch,
      revision: this.revision,
      resetAt: this.resetAt,
      contentVersion,
      serverTime,
      full: true,
      ...this.areasSince(-1),
    };
  }

  // http.md §3, without the checks of each operation: the double takes what the client sends as valid.
  sync(batch: SentBatch, contentVersion: string) {
    if (batch.epoch !== this.epoch) return this.epochMismatch();
    const next = this.revision + 1;
    let changed = false;
    const results = batch.operations.map(({ id, ...operation }) => {
      const content = JSON.stringify(operation);
      const before = this.seen.get(id);
      if (before !== undefined)
        return { id, status: before === content ? 'duplicate' : 'uuid_reused' };
      this.seen.set(id, content);
      const at = operation.at > batch.sentAt ? batch.sentAt : operation.at;
      const current = operation.contentVersion === contentVersion;
      changed = this.apply({ id, ...operation, at }, current, next) || changed;
      const stale = operation.contentVersion !== undefined && !current;
      return { id, status: stale ? 'stale_content' : 'applied' };
    });
    if (changed) this.revision = next;
    const known = batch.knownRevision ?? 0;
    const full =
      known === 0 || known > this.revision || batch.knownContentVersion !== contentVersion;
    return {
      status: 200,
      json: {
        epoch: this.epoch,
        revision: this.revision,
        serverTime: batch.sentAt,
        contentVersion,
        results,
        changes: { full, ...this.areasSince(full ? -1 : known) },
      },
    };
  }

  reset(epoch: number, at: string) {
    if (epoch !== this.epoch) return this.epochMismatch();
    this.epoch += 1;
    this.revision += 1;
    this.resetAt = at;
    this.rows = new Map();
    this.preferences = null;
    return { status: 200, json: { epoch: this.epoch, revision: this.revision } };
  }

  private epochMismatch() {
    const json = { ...errorBody('epoch_mismatch'), epoch: this.epoch, revision: this.revision };
    return { status: 409, json };
  }

  private tableOf(area: Area): Map<string, Row> {
    const table = this.rows.get(area) ?? new Map<string, Row>();
    this.rows.set(area, table);
    return table;
  }

  // A row takes the revision only when something in it changed (FR-010).
  private write(
    area: Area,
    key: string[],
    blank: object,
    change: (row: Row) => void,
    revision = this.revision,
  ): boolean {
    const stored = this.tableOf(area).get(key.join('|'));
    const row = structuredClone(stored ?? { ...blank, revision: 0 }) as Row;
    change(row);
    if (stored !== undefined && JSON.stringify(row) === JSON.stringify(stored)) return false;
    this.tableOf(area).set(key.join('|'), { ...row, revision });
    return true;
  }

  private apply(operation: SentOperation, current: boolean, revision: number): boolean {
    const [family] = operation.type.split('.');
    if (family === 'exercise') return this.applyExercise(operation, current, revision);
    if (family === 'workshop') return this.applyWorkshop(operation, current, revision);
    if (family === 'checkpoint') return this.applyCheckpoint(operation, current, revision);
    if (family === 'route') return this.applyRoute(operation, revision);
    return this.applyPreference(operation, revision);
  }

  private applyExercise(operation: SentOperation, current: boolean, revision: number): boolean {
    const { type, exerciseId, at } = operation;
    if (type === 'exercise.draft') {
      const draft = { exerciseId, code: operation.code, starterHash: operation.starterHash, at };
      return this.write(
        'drafts',
        [exerciseId],
        { exerciseId, at: null },
        (row) => overwrite(row, draft),
        revision,
      );
    }
    return this.write(
      'exercises',
      [exerciseId],
      blankExercise(exerciseId),
      (row) => EXERCISE_MERGES[type]!(row, operation, current),
      revision,
    );
  }

  private applyWorkshop(operation: SentOperation, current: boolean, revision: number): boolean {
    const { type, workshopId, language, at } = operation;
    const key = [language, workshopId];
    if (type === 'workshop.objective') {
      const { objectiveKey } = operation;
      return this.write(
        'workshops.objectives',
        [...key, objectiveKey],
        { workshopId, language, objectiveKey, observedAt: null },
        (row) => (row.observedAt = earliest(row.observedAt, at)),
        revision,
      );
    }
    if (type === 'workshop.step') {
      const { stepKey, marked } = operation;
      const step = { workshopId, language, stepKey, marked, at };
      return this.write(
        'workshops.steps',
        [...key, stepKey],
        { at: null },
        (row) => overwrite(row, step),
        revision,
      );
    }
    return this.write(
      'workshops.progress',
      key,
      blankWorkshop(language, workshopId),
      (row) => {
        if (type === 'workshop.note') row.note = lastWrite(row.note, { text: operation.text, at });
        if (type === 'workshop.prediction') {
          row.answer = lastWrite(row.answer, { value: operation.answer, at });
          const granted = { value: operation.correct && current, at };
          row.predictionCorrect = datedFlag(row.predictionCorrect, granted);
        }
      },
      revision,
    );
  }

  private applyCheckpoint(operation: SentOperation, current: boolean, revision: number): boolean {
    const { worldId, answer, passed, at } = operation;
    return this.write(
      'campaign.checkpoints',
      [worldId],
      { worldId, passed: false, passedAt: null, lastAnswer: null },
      (row) => {
        row.lastAnswer = lastWrite(row.lastAnswer, { value: answer, at });
        const stored = { value: row.passed, at: row.passedAt };
        const flag = datedFlag(stored, { value: passed && current, at });
        row.passed = flag.value;
        row.passedAt = flag.at;
      },
      revision,
    );
  }

  private applyRoute(operation: SentOperation, revision: number): boolean {
    const { type, at } = operation;
    const [area, names] =
      type === 'route.mark'
        ? (['route.marks', ['kind', 'itemKey', 'marked']] as const)
        : type === 'route.quiz'
          ? (['route.quiz', ['stepId', 'answer']] as const)
          : (['route.notes', ['language', 'field', 'body']] as const);
    const incoming = {
      ...Object.fromEntries(names.map((name) => [name, operation[name]])),
      at,
    };
    return this.write(
      area,
      KEY_FIELDS[area].map((field) => operation[field] as string),
      { at: null },
      (row) => overwrite(row, incoming),
      revision,
    );
  }

  private applyPreference(operation: SentOperation, revision: number): boolean {
    const [group, language] = PREFERENCE_PATHS[operation.name as string]!;
    const blank = {
      routeLanguage: null,
      focusMinutes: null,
      labSelected: { rust: null, go: null },
      revision: 0,
    };
    const row: Row = structuredClone(this.preferences ?? blank);
    const holder = language === undefined ? row : row[group];
    const field = language ?? group;
    holder[field] = lastWrite(holder[field], { value: operation.value, at: operation.at });
    if (JSON.stringify(row) === JSON.stringify(this.preferences)) return false;
    this.preferences = { ...row, revision };
    return true;
  }

  private areasSince(revision: number) {
    const rowsOf = (area: Area): Row[] =>
      [...(this.rows.get(area) ?? [])]
        .toSorted(([a], [b]) => (a < b ? -1 : 1))
        .flatMap(([, row]) => (row.revision > revision ? [structuredClone(row)] : []));
    const preferences = this.preferences;
    return {
      exercises: rowsOf('exercises'),
      drafts: rowsOf('drafts'),
      campaign: { seals: rowsOf('campaign.seals'), checkpoints: rowsOf('campaign.checkpoints') },
      workshops: {
        progress: rowsOf('workshops.progress'),
        objectives: rowsOf('workshops.objectives'),
        steps: rowsOf('workshops.steps'),
      },
      route: {
        marks: rowsOf('route.marks'),
        quiz: rowsOf('route.quiz'),
        notes: rowsOf('route.notes'),
      },
      preferences:
        preferences !== null && preferences.revision > revision
          ? structuredClone(preferences)
          : null,
    };
  }
}
