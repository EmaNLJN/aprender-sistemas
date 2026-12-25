import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import {
  lostSince,
  type Loss,
  type LossMarks,
  type ProgressSync,
  type ProgressSyncState,
  type StorageMode,
  type SyncStatus,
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
  readonly lost: Loss | null;
  readonly hasFile: boolean;
}

// What was lost cannot be kept any more, and only asking says so.
const isAboutALoss = ({ left }: SignOutQuestionState): boolean =>
  left.reason === 'rejected' || left.reason === 'erased';

function lossSinceAsked(
  asked: SignOutQuestionState | null,
  rejectedCount: number | null,
  epochChange: ProgressSyncState['epochChange'],
): Loss | null {
  const since = asked?.since ?? null;
  if (since === null || rejectedCount === null) return null;
  return lostSince(since, { rejectedCount, epochChange, unsentCount: since.unsentCount });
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
  const rejectedCount = useEngineValue(sync, (state) => state.rejectedCount);
  const epochChange = useEngineValue(sync, (state) => state.epochChange);
  const hasFile = useEngineValue(sync, () => sync !== null && sync.downloadUnsent() !== null);
  if (asked === null) return null;
  const lost = lossSinceAsked(asked, rejectedCount, epochChange);
  return asItStands(asked, { mode, status, unsentCount, lost, hasFile: hasFile === true });
}

function asItStands(asked: SignOutQuestionState, engine: EngineNow): SignOutQuestionState {
  if (isAboutALoss(asked)) return asked;
  if (engine.lost !== null) {
    return { ...asked, downloadable: engine.hasFile, left: { ...engine.lost, keepable: false } };
  }
  const keepable = asked.left.keepable && (engine.mode === null || engine.mode === 'browser');
  const reason = TROUBLES.includes(engine.status) ? String(engine.status) : asked.left.reason;
  const count = engine.unsentCount || asked.left.count;
  return { ...asked, left: { count, reason, keepable } };
}

// Everything arrived, so the sign-out goes on as the person asked.
function everythingArrived(since: LossMarks, now: ProgressSyncState): boolean {
  return lostSince(since, now) === null && now.status === 'synced' && now.unsentCount === 0;
}

// The dialog of the other account takes over: nothing is decided under it.
const isWithAnotherAccount = (sync: ProgressSync | null): boolean =>
  sync !== null && sync.state.getState().accountMismatch !== null;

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
  const [phase, setPhase] = useState<SignOutPhase | null>(null);
  const [failure, setFailure] = useState<FailureDescription | null>(null);

  useEffect(() => {
    if (question === null) return undefined;
    const since = isAboutALoss(question) ? null : question.since;
    return sync?.state.subscribe((state) => {
      if (state.accountMismatch !== null) answer('stay');
      else if (since !== null && everythingArrived(since, state)) answer('keep');
    });
  }, [sync, question, answer]);

  const choose = (left: SignOutLeftover): Promise<SignOutAnswer> => {
    if (isWithAnotherAccount(sync)) return Promise.resolve('stay');
    // The student still writing: keeping loses nothing.
    if (left.keepable && left.reason === STILL_WRITING) return Promise.resolve('keep');
    const downloadable = sync !== null && sync.downloadUnsent() !== null;
    const interrupting = isAwayFrom(buttonRef.current);
    interruptedRef.current = interrupting;
    const since = sync?.state.getState() ?? null;
    return ask({ left, downloadable, interrupting, since });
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
    setPhase(null);
    // The dialog of the other account is already on screen: «Tu cuenta» does not come back over it.
    if (isWithAnotherAccount(sync)) return;
    const description = describeFailure(outcome.failure, []);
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
