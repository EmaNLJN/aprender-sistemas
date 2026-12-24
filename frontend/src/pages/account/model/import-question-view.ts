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

export const selectOpenQuestion: (state: ProgressSyncState) => ImportQuestion | null = () => {
  throw new Error('not implemented');
};

export const importViewOf: (
  question: ImportQuestion | null,
  phase: ImportPhase,
) => ImportView = () => {
  throw new Error('not implemented');
};

export const outcomeOf: (
  before: ImportReport | null,
  after: Pick<ProgressSyncState, 'lastImport' | 'importNotice'>,
  fallback: string,
) => ImportOutcome = () => {
  throw new Error('not implemented');
};
