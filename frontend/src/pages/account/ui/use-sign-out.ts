import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import type {
  ProgressSync,
  ProgressSyncState,
  StorageMode,
  SyncStatus,
} from '../../../features/progress-sync';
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

function useEngineValue<Value>(
  sync: ProgressSync | null,
  select: (state: ProgressSyncState) => Value,
): Value | null {
  const subscribe = useCallback(
    (changed: () => void) => sync?.state.subscribe(changed) ?? (() => undefined),
    [sync],
  );
  return useSyncExternalStore(subscribe, () =>
    sync === null ? null : select(sync.state.getState()),
  );
}

const STILL_WRITING = 'still-writing';

// The statuses that say why something is still here; each one names its reason.
const TROUBLES: readonly (string | null)[] = ['offline', 'signed-out', 'error', 'outdated'];

interface EngineNow {
  readonly mode: StorageMode | null;
  readonly status: SyncStatus | null;
  readonly unsentCount: number | null;
  readonly otherAccount: boolean | null;
}

// The engine goes on while the question is open, and so do the other tabs. With no engine, or one
// that is not running, there is nothing newer than what was asked.
function useQuestionAsItStands(
  asked: SignOutQuestionState | null,
  sync: ProgressSync | null,
): SignOutQuestionState | null {
  const mode = useEngineValue(sync, (state) => state.mode);
  const status = useEngineValue(sync, (state) => state.status);
  const unsentCount = useEngineValue(sync, (state) => state.unsentCount);
  const otherAccount = useEngineValue(sync, (state) => state.accountMismatch !== null);
  return asked === null ? null : asItStands(asked, { mode, status, unsentCount, otherAccount });
}

function reasonNow({ status, otherAccount }: EngineNow, asked: string): string {
  if (otherAccount === true) return 'account-changed';
  return TROUBLES.includes(status) ? String(status) : asked;
}

function asItStands(asked: SignOutQuestionState, engine: EngineNow): SignOutQuestionState {
  const keepable = asked.left.keepable && (engine.mode === null || engine.mode === 'browser');
  const reason = reasonNow(engine, asked.left.reason);
  const count = engine.unsentCount || asked.left.count;
  return { ...asked, left: { count, reason, keepable } };
}

// Everything arrived, so the sign-out goes on as the person asked. With another account in the
// session, what waits in the browser is safe: the sign-out gets its 409, which says so.
function nothingToAsk(asked: ProgressSyncState, now: ProgressSyncState): boolean {
  if (now.accountMismatch !== null) return now.mode === 'browser';
  // A refusal and an erasure elsewhere empty the queue too, and then nothing arrived.
  const lost = now.rejectedCount > asked.rejectedCount || now.epochChange !== asked.epochChange;
  return now.status === 'synced' && now.unsentCount === 0 && !lost;
}

// Over «Tu cuenta» the question follows the click on «Salir»; anywhere else it interrupts.
function isAwayFrom(button: HTMLButtonElement | null): boolean {
  if (button === null) return true;
  const dialog = document.activeElement?.closest('dialog') ?? null;
  return dialog !== null && dialog !== button.closest('dialog');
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
  const shownQuestion = useQuestionAsItStands(question, sync);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const interruptedRef = useRef(false);
  const askedAtRef = useRef<ProgressSyncState | null>(null);
  const [phase, setPhase] = useState<SignOutPhase | null>(null);
  const [failure, setFailure] = useState<FailureDescription | null>(null);

  useEffect(
    () =>
      sync?.state.subscribe((state) => {
        const asked = askedAtRef.current;
        if (asked !== null && nothingToAsk(asked, state)) answer('keep');
      }),
    [sync, answer],
  );

  // Another account in the session, or the student still writing: keeping loses nothing.
  const keepsWithoutAsking = ({ keepable, reason }: SignOutLeftover): boolean => {
    if (!keepable) return false;
    return (
      reason === STILL_WRITING || (sync !== null && sync.state.getState().accountMismatch !== null)
    );
  };

  const choose = (left: SignOutLeftover): Promise<SignOutAnswer> => {
    if (keepsWithoutAsking(left)) return Promise.resolve('keep');
    const downloadable = sync !== null && sync.downloadUnsent() !== null;
    const interrupting = isAwayFrom(buttonRef.current);
    interruptedRef.current = interrupting;
    askedAtRef.current = sync?.state.getState() ?? null;
    return ask({ left, downloadable, interrupting });
  };

  // The closing question gave the focus back where it was, unless that place is gone.
  const focusAfterStaying = (): void => {
    const restored = interruptedRef.current && document.activeElement !== document.body;
    if (restored) return;
    if (buttonRef.current === null) focusWithoutButton();
    else buttonRef.current.focus();
  };

  const leave = useGuardedSubmit(async () => {
    interruptedRef.current = false;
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
      focusAfterStaying();
      return;
    }
    const description = describeFailure(outcome.failure, []);
    setPhase(null);
    setFailure(description);
    onFailed();
    if (description.retryAfterSeconds !== null) countdown.start(description.retryAfterSeconds);
  });

  const stopCountdown = countdown.stop;
  const forgetFailure = useCallback((): void => {
    setFailure(null);
    stopCountdown();
  }, [stopCountdown]);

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
    forgetFailure,
    question: shownQuestion,
    answer,
    download,
  };
};

export default useSignOut;
