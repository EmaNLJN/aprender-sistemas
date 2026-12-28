import { useId, useRef } from 'react';
import type { ProgressSync } from '../../../features/progress-sync';
import ImportOutcomeView from './ImportOutcomeView';
import ImportQuestionPrompt from './ImportQuestionPrompt';
import ImportWaiting from './ImportWaiting';
import { QUESTION_TITLE } from './local-progress-texts';
import useImportDialog from './use-import-dialog';
import useImportQuestion from './use-import-question';

interface ImportQuestionFlowProps {
  readonly sync: ProgressSync;
  reloadDocument(): void;
}

const ImportQuestionFlow = ({ sync, reloadDocument }: ImportQuestionFlowProps) => {
  const { view, answer, leave, finish } = useImportQuestion(sync);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const messageRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const textId = useId();
  const step = view.kind === 'question' ? view.question.stage : view.kind;
  const isOpen = view.kind !== 'hidden';
  const isQuiet = view.kind === 'done' && view.quiet;

  useImportDialog({ dialogRef, titleRef, messageRef, step, isOpen, isQuiet });

  if (view.kind === 'hidden') return null;
  const describedBy = view.kind === 'question' ? textId : undefined;

  const close = (): void => {
    if (view.kind === 'done' && !view.quiet && view.outcome.kind === 'report') {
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
      leave();
      return;
    }
    close();
  };

  return (
    <dialog
      ref={dialogRef}
      className={`form-dialog ${isQuiet ? 'import-result-notice' : 'import-question-dialog'}`}
      open={isQuiet ? true : undefined}
      aria-labelledby={titleId}
      aria-describedby={describedBy}
      onClose={dismiss}
    >
      <div className="dialog-content">
        <h2 ref={titleRef} id={titleId} tabIndex={-1} aria-describedby={describedBy}>
          {QUESTION_TITLE}
        </h2>
        {view.kind === 'question' ? (
          <ImportQuestionPrompt question={view.question} textId={textId} onAnswer={answer} />
        ) : null}
        {view.kind === 'sending' ? <ImportWaiting regionRef={messageRef} onLeave={leave} /> : null}
        {view.kind === 'done' ? (
          <ImportOutcomeView
            outcome={view.outcome}
            regionRef={messageRef}
            quiet={view.quiet}
            onDone={close}
          />
        ) : null}
      </div>
    </dialog>
  );
};

export default ImportQuestionFlow;
