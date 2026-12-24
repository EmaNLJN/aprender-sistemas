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
  finish(): void;
}

function declining(current: ImportPhase): ImportPhase {
  return current.kind === 'sending' ? { kind: 'sending', declined: true } : current;
}

function afterSending(outcome: ImportOutcome) {
  return (current: ImportPhase): ImportPhase =>
    current.kind === 'sending' && current.declined ? IDLE : { kind: 'done', outcome };
}

async function sendOffer(sync: ProgressSync): Promise<ImportOutcome> {
  const before = sync.state.getState().lastImport;
  try {
    await sync.answerImport(true);
    return outcomeOf(before, sync.state.getState(), UNEXPECTED_MESSAGE);
  } catch {
    return { kind: 'failure', notice: UNEXPECTED_MESSAGE };
  }
}

const useImportQuestion = (sync: ProgressSync): ImportQuestionControls => {
  const question = useStore(sync.state, selectOpenQuestion);
  const [phase, setPhase] = useState<ImportPhase>(IDLE);
  const view = importViewOf(question, phase);

  const answer = async (yes: boolean): Promise<void> => {
    if (view.kind !== 'question') return;
    const { stage, source } = view.question;
    if (stage === 'confirm' || source === 'export') {
      if (!yes) setPhase(declining);
      await sync.answerImport(yes);
      return;
    }
    if (!yes) {
      await sync.answerImport(false);
      return;
    }
    setPhase({ kind: 'sending', declined: false });
    setPhase(afterSending(await sendOffer(sync)));
  };

  return { view, answer, finish: () => setPhase(IDLE) };
};

export default useImportQuestion;
