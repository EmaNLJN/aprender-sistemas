import { useState } from 'react';
import { useStore } from 'zustand';
import type { ProgressSync } from '../../../features/progress-sync';
import { UNEXPECTED_MESSAGE } from '../../../shared/ui/form';
import {
  IDLE,
  importViewOf,
  outcomeOf,
  selectOpenQuestion,
  type ImportOutcome,
  type ImportPhase,
  type ImportView,
} from '../model/import-question-view';

export interface ImportQuestionControls {
  readonly view: ImportView;
  answer(yes: boolean): Promise<void>;
  leave(): void;
  finish(): void;
}

type SendingPhase = Extract<ImportPhase, { kind: 'sending' }>;

function whileSending(change: Partial<SendingPhase>) {
  return (current: ImportPhase): ImportPhase =>
    current.kind === 'sending' ? { ...current, ...change } : current;
}

function afterSending(outcome: ImportOutcome) {
  return (current: ImportPhase): ImportPhase => {
    if (current.kind !== 'sending') return current;
    if (current.declined) return IDLE;
    return { kind: 'done', outcome, quiet: current.dismissed };
  };
}

async function sendOffer(sync: ProgressSync): Promise<ImportOutcome> {
  const before = sync.state.getState().lastImport;
  try {
    await sync.answerImport(true);
    return outcomeOf(before, sync.state.getState(), UNEXPECTED_MESSAGE);
  } catch {
    // The client left its question open: a «no» closes it without sending anything.
    await sync.answerImport(false);
    const { lastImport } = sync.state.getState();
    return outcomeOf(before, { lastImport, importNotice: null }, UNEXPECTED_MESSAGE);
  }
}

const useImportQuestion = (sync: ProgressSync): ImportQuestionControls => {
  const question = useStore(sync.state, selectOpenQuestion);
  const lastImport = useStore(sync.state, (state) => state.lastImport);
  const [phase, setPhase] = useState<ImportPhase>(IDLE);
  const view = importViewOf(question, phase, lastImport);

  const answer = async (yes: boolean): Promise<void> => {
    if (view.kind !== 'question') return;
    const { stage, source } = view.question;
    if (stage === 'confirm' || source === 'export') {
      setPhase(whileSending(yes ? { dismissed: false } : { declined: true }));
      await sync.answerImport(yes);
      return;
    }
    if (!yes) {
      await sync.answerImport(false);
      return;
    }
    setPhase({ kind: 'sending', declined: false, dismissed: false, before: lastImport });
    setPhase(afterSending(await sendOffer(sync)));
  };

  return {
    view,
    answer,
    leave: () => setPhase(whileSending({ dismissed: true })),
    finish: () => setPhase({ kind: 'closed' }),
  };
};

export default useImportQuestion;
