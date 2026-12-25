import { useEffect, useId, useRef } from 'react';
import { UNSENT_COPY_HINT } from '../../../features/progress-sync';
import {
  BACK_TO_WORKSHOP,
  DISCARD_AND_LEAVE,
  DISCARD_AND_LEAVE_HINT,
  DOWNLOAD_COPY,
  KEEP_AND_LEAVE,
  KEEP_AND_LEAVE_HINT,
  LEAVE_UNSENT,
  LEAVE_UNSENT_HINT,
  SIGN_OUT_QUESTION_TITLE,
  unsentChanges,
} from './account-texts';
import AccountSubdialog from './AccountSubdialog';
import SignOutChoice from './SignOutChoice';
import type { SignOutAnswer, SignOutQuestionState } from './use-sign-out-question';

interface SignOutQuestionProps {
  readonly question: SignOutQuestionState;
  onAnswer(choice: SignOutAnswer): void;
  onDownload(): void;
}

const SignOutQuestion = ({ question, onAnswer, onDownload }: SignOutQuestionProps) => {
  const backRef = useRef<HTMLButtonElement>(null);
  const reasonId = useId();
  const { left, downloadable, interrupting } = question;
  useEffect(() => {
    if (!interrupting) backRef.current?.focus();
  }, [interrupting]);
  return (
    <AccountSubdialog
      title={SIGN_OUT_QUESTION_TITLE}
      describedBy={reasonId}
      startOnTitle={interrupting}
      onClose={() => onAnswer('stay')}
    >
      <p id={reasonId}>{unsentChanges(left.count, left.reason)}</p>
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
              hint={UNSENT_COPY_HINT}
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
    </AccountSubdialog>
  );
};

export default SignOutQuestion;
