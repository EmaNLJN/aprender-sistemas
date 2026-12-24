import type {
  ImportQuestion,
  ImportReport,
  ProgressSyncState,
} from '../../../features/progress-sync';

export type ImportOutcome =
  | { readonly kind: 'report'; readonly report: ImportReport }
  | { readonly kind: 'failure'; readonly notice: string };

export type ImportPhase =
  | { readonly kind: 'idle' }
  | { readonly kind: 'sending'; readonly declined: boolean }
  | { readonly kind: 'done'; readonly outcome: ImportOutcome };

export type ImportView =
  | { readonly kind: 'hidden' }
  | { readonly kind: 'question'; readonly question: ImportQuestion }
  | { readonly kind: 'sending' }
  | { readonly kind: 'done'; readonly outcome: ImportOutcome };

export const IDLE: ImportPhase = { kind: 'idle' };

const HIDDEN: ImportView = { kind: 'hidden' };
const SENDING: ImportView = { kind: 'sending' };

export function selectOpenQuestion(state: ProgressSyncState): ImportQuestion | null {
  return state.status === null ? null : state.importQuestion;
}

export function importViewOf(question: ImportQuestion | null, phase: ImportPhase): ImportView {
  if (phase.kind === 'sending') {
    return question !== null && question.stage === 'confirm'
      ? { kind: 'question', question }
      : SENDING;
  }
  if (question !== null) return { kind: 'question', question };
  if (phase.kind === 'done') return { kind: 'done', outcome: phase.outcome };
  return HIDDEN;
}

export function outcomeOf(
  before: ImportReport | null,
  after: Pick<ProgressSyncState, 'lastImport' | 'importNotice'>,
  fallback: string,
): ImportOutcome {
  if (after.lastImport !== null && after.lastImport !== before) {
    return { kind: 'report', report: after.lastImport };
  }
  return { kind: 'failure', notice: after.importNotice ?? fallback };
}
