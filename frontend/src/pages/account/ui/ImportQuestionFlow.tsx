import { useEffect, useId, useLayoutEffect, useRef } from 'react';
import type { ProgressSync } from '../../../features/progress-sync';
import ImportOutcomeView from './ImportOutcomeView';
import {
  ANSWER_CONFIRM,
  ANSWER_NO,
  ANSWER_YES,
  IMPORTING,
  QUESTION_TITLE,
  questionText,
} from './local-progress-texts';
import useImportQuestion from './use-import-question';

interface ImportQuestionFlowProps {
  readonly sync: ProgressSync;
  reloadDocument(): void;
}

const ImportQuestionFlow = ({ sync, reloadDocument }: ImportQuestionFlowProps) => {
  const { view, answer, finish } = useImportQuestion(sync);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const messageRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const textId = useId();
  const step = view.kind === 'question' ? view.question.stage : view.kind;
  const isOpen = view.kind !== 'hidden';

  // The dialog leaves by being removed, which does not give the focus back by itself.
  useLayoutEffect(() => {
    if (!isOpen) return undefined;
    const opener = document.activeElement;
    return () => {
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, [isOpen]);

  useEffect(() => {
    const element = dialogRef.current;
    if (element === null) return;
    if (!element.open) element.showModal();
    const asking = step === 'offer' || step === 'confirm';
    (asking ? titleRef : messageRef).current?.focus();
  }, [step]);

  if (view.kind === 'hidden') return null;

  const close = (): void => {
    if (view.kind === 'done' && view.outcome.kind === 'report') {
      reloadDocument();
      return;
    }
    finish();
  };
  const dismiss = (): void => {
    if (view.kind === 'question') {
      void answer(false);
      return;
    }
    if (view.kind === 'sending') {
      dialogRef.current?.showModal();
      return;
    }
    close();
  };

  return (
    <dialog
      ref={dialogRef}
      className="import-question-dialog"
      aria-labelledby={titleId}
      aria-describedby={view.kind === 'question' ? textId : undefined}
      onClose={dismiss}
    >
      <div className="dialog-content">
        <h2
          ref={titleRef}
          id={titleId}
          tabIndex={-1}
          aria-describedby={view.kind === 'question' ? textId : undefined}
        >
          {QUESTION_TITLE}
        </h2>
        {view.kind === 'question' ? (
          <>
            <p id={textId}>{questionText(view.question)}</p>
            <div className="dialog-actions">
              <button type="button" className="button dark" onClick={() => void answer(true)}>
                {view.question.stage === 'confirm' ? ANSWER_CONFIRM : ANSWER_YES}
              </button>
              <button type="button" className="button secondary" onClick={() => void answer(false)}>
                {ANSWER_NO}
              </button>
            </div>
          </>
        ) : null}
        {view.kind === 'sending' ? (
          <div ref={messageRef} role="status" tabIndex={-1}>
            <p>{IMPORTING}</p>
          </div>
        ) : null}
        {view.kind === 'done' ? (
          <ImportOutcomeView outcome={view.outcome} regionRef={messageRef} onDone={close} />
        ) : null}
      </div>
    </dialog>
  );
};

export default ImportQuestionFlow;
