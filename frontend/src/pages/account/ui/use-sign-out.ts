import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import type { ProgressSync } from '../../../features/progress-sync';
import {
  signOut,
  useSignOutProgress,
  type SignOutLeftover,
  type SignOutPhase,
} from '../../../features/sign-in';
import { forgetContentCopy } from '../../../shared/api/content';
import { useApiClient } from '../../../shared/api/http';
import { downloadJsonFile } from '../../../shared/lib/download-file';
import {
  describeFailure,
  useGuardedSubmit,
  useRetryCountdown,
  type FailureDescription,
} from '../../../shared/ui/form';
import useSignOutQuestion, {
  type SignOutAnswer,
  type SignOutQuestionState,
} from './use-sign-out-question';

interface SignOutOptions {
  readonly userId: number;
  readonly sync: ProgressSync | null;
  reloadDocument(): void;
  onFailed(): void;
  focusWithoutButton(): void;
}

// Another tab may turn the shared computer on while the question is open.
function useKeptInBrowser(sync: ProgressSync | null): boolean {
  const subscribe = useCallback(
    (changed: () => void) => sync?.state.subscribe(changed) ?? (() => undefined),
    [sync],
  );
  return useSyncExternalStore(
    subscribe,
    () => sync === null || sync.state.getState().mode === 'browser',
  );
}

function asItStands(asked: SignOutQuestionState, inBrowser: boolean): SignOutQuestionState {
  const keepable = asked.left.keepable && inBrowser;
  return { ...asked, left: { ...asked.left, keepable } };
}

const useSignOut = ({
  userId,
  sync,
  reloadDocument,
  onFailed,
  focusWithoutButton,
}: SignOutOptions) => {
  const client = useApiClient();
  const progress = useSignOutProgress();
  const countdown = useRetryCountdown();
  const { question, ask, answer } = useSignOutQuestion();
  const inBrowser = useKeptInBrowser(sync);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [phase, setPhase] = useState<SignOutPhase | null>(null);
  const [failure, setFailure] = useState<FailureDescription | null>(null);

  // The session is of another account: the sign-out gets its 409, which says so and discards nothing.
  useEffect(
    () =>
      sync?.state.subscribe(({ accountMismatch }) => {
        if (accountMismatch !== null) answer('keep');
      }),
    [sync, answer],
  );

  const choose = (left: SignOutLeftover): Promise<SignOutAnswer> => {
    if (sync !== null && sync.state.getState().accountMismatch !== null) {
      return Promise.resolve('keep');
    }
    const downloadable = sync !== null && sync.downloadUnsent() !== null;
    return ask({ left, downloadable });
  };

  const leave = useGuardedSubmit(async () => {
    setFailure(null);
    const outcome = await signOut({
      client,
      userId,
      forgetContentCopy,
      progress: progress ?? undefined,
      choose,
      onPhase: setPhase,
    });
    if (outcome.kind === 'signed-out') {
      reloadDocument();
      return;
    }
    if (outcome.kind === 'stayed') {
      // eslint-disable-next-line @eslint-react/dom-no-flush-sync -- a disabled button cannot take the focus
      flushSync(() => setPhase(null));
      if (buttonRef.current === null) focusWithoutButton();
      else buttonRef.current.focus();
      return;
    }
    const description = describeFailure(outcome.failure, []);
    setPhase(null);
    setFailure(description);
    onFailed();
    if (description.retryAfterSeconds !== null) countdown.start(description.retryAfterSeconds);
  });

  const download = (): void => {
    const file = sync?.downloadUnsent();
    if (file) downloadJsonFile(file);
  };

  return {
    phase,
    failure,
    waiting: countdown.waiting,
    buttonRef,
    leave,
    question: question === null ? null : asItStands(question, inBrowser),
    answer,
    download,
  };
};

export default useSignOut;
