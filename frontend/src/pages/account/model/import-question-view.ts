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
  | {
      readonly kind: 'sending';
      readonly declined: boolean;
      // The person closed the wait: the dialog comes back with the result.
      readonly dismissed: boolean;
      // The report there was before: a different one means the import ended.
      readonly before: ImportReport | null;
    }
  // Quiet: the person had left the wait and is doing something else.
  | { readonly kind: 'done'; readonly outcome: ImportOutcome; readonly quiet: boolean }
  | { readonly kind: 'closed' };

export type ImportView =
  | { readonly kind: 'hidden' }
  | { readonly kind: 'question'; readonly question: ImportQuestion }
  | { readonly kind: 'sending' }
  | { readonly kind: 'done'; readonly outcome: ImportOutcome; readonly quiet: boolean };

export const IDLE: ImportPhase = { kind: 'idle' };

const HIDDEN: ImportView = { kind: 'hidden' };
const SENDING: ImportView = { kind: 'sending' };

export function selectOpenQuestion(state: ProgressSyncState): ImportQuestion | null {
  return state.status === null ? null : state.importQuestion;
}

type SendingPhase = Extract<ImportPhase, { kind: 'sending' }>;

function viewWhileSending(
  question: ImportQuestion | null,
  phase: SendingPhase,
  lastImport: ImportReport | null,
): ImportView {
  if (question !== null && question.stage === 'confirm') return { kind: 'question', question };
  if (phase.declined) return HIDDEN;
  if (lastImport !== null && lastImport !== phase.before) {
    const outcome = { kind: 'report', report: lastImport } as const;
    return { kind: 'done', outcome, quiet: phase.dismissed };
  }
  return phase.dismissed ? HIDDEN : SENDING;
}

export function importViewOf(
  question: ImportQuestion | null,
  phase: ImportPhase,
  lastImport: ImportReport | null,
): ImportView {
  if (phase.kind === 'sending') return viewWhileSending(question, phase, lastImport);
  // The client may not have closed its first question yet.
  if (phase.kind === 'closed' && question?.stage === 'offer') return HIDDEN;
  if (question !== null) return { kind: 'question', question };
  if (phase.kind === 'done') return phase;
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
