import { useEffect, useId, useRef } from 'react';
import {
  BACK_TO_WORKSHOP,
  DISCARD_AND_LEAVE,
  DISCARD_AND_LEAVE_HINT,
  DOWNLOAD_COPY,
  DOWNLOAD_COPY_HINT,
  KEEP_AND_LEAVE,
  KEEP_AND_LEAVE_HINT,
  LEAVE_UNSENT,
  LEAVE_UNSENT_HINT,
  SIGN_OUT_QUESTION_TITLE,
  unsentChanges,
} from './account-texts';
import SignOutChoice from './SignOutChoice';
import type { SignOutAnswer, SignOutQuestionState } from './use-sign-out-question';

interface SignOutQuestionProps {
  readonly question: SignOutQuestionState;
  onAnswer(choice: SignOutAnswer): void;
  onDownload(): void;
}

const SignOutQuestion = ({ question, onAnswer, onDownload }: SignOutQuestionProps) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const { left, downloadable } = question;
  useEffect(() => {
    const element = dialogRef.current;
    if (element !== null && !element.open) element.showModal();
    backRef.current?.focus();
  }, []);
  return (
    <dialog
      ref={dialogRef}
      className="account-subdialog"
      aria-labelledby={titleId}
      onClose={() => onAnswer('stay')}
    >
      <div className="dialog-content">
        <h2 id={titleId}>{SIGN_OUT_QUESTION_TITLE}</h2>
        <p>{unsentChanges(left.count, left.reason)}</p>
        {left.keepable ? (
          <>
            <SignOutChoice
              label={KEEP_AND_LEAVE}
              hint={KEEP_AND_LEAVE_HINT}
              onChoose={() => onAnswer('keep')}
            />
            <SignOutChoice
              label={DISCARD_AND_LEAVE}
              hint={DISCARD_AND_LEAVE_HINT}
              onChoose={() => onAnswer('discard')}
            />
          </>
        ) : (
          <>
            {downloadable ? (
              <SignOutChoice
                label={DOWNLOAD_COPY}
                hint={DOWNLOAD_COPY_HINT}
                emphasis="dark"
                onChoose={onDownload}
              />
            ) : null}
            <SignOutChoice
              label={LEAVE_UNSENT}
              hint={LEAVE_UNSENT_HINT}
              onChoose={() => onAnswer('discard')}
            />
          </>
        )}
        <div className="dialog-actions">
          <button
            ref={backRef}
            type="button"
            className="button secondary"
            onClick={() => onAnswer('stay')}
          >
            {BACK_TO_WORKSHOP}
          </button>
        </div>
      </div>
    </dialog>
  );
};

export default SignOutQuestion;
