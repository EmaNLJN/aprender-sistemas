import {
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
  type ReactNode,
  type SyntheticEvent,
} from 'react';
import { reloadDocument } from '../../../shared/lib/reload-document';
import {
  useGuardedSubmit,
  useRetryCountdown,
  type FailureDescription,
} from '../../../shared/ui/form';
import { RESULT_TITLE, linksOf } from '../model/link-texts';
import { needsPassword, reactionTo } from '../model/react-to-failure';
import type { ActionResult, DialogEnd, DialogStart, InviteEntry } from '../model/types';
import ConfirmStep from './ConfirmStep';
import FailureNotice from './FailureNotice';
import LinksStep from './LinksStep';
import PasswordStep from './PasswordStep';

type Step =
  | { readonly kind: 'confirm' | 'sending' | 'password' | 'failed' }
  | { readonly kind: 'links' | 'leaving'; readonly entries: readonly InviteEntry[] };

interface ActionDialogProps {
  readonly adminId: number;
  readonly start: DialogStart;
  readonly notFoundMessage: string;
  readonly withoutMail?: string;
  send(): Promise<ActionResult>;
  onFinish(end: DialogEnd): void;
}

const PASSWORD_TITLE = 'Confirmá tu contraseña para seguir';

function firstStep(start: DialogStart): Step {
  return { kind: start.kind === 'send' ? 'sending' : 'confirm' };
}

function titleOf(step: Step, title: string): string {
  if (step.kind === 'password') return PASSWORD_TITLE;
  return step.kind === 'links' || step.kind === 'leaving' ? RESULT_TITLE : title;
}

function endOf(step: Step): DialogEnd {
  if (step.kind === 'password') return 'unchanged';
  return step.kind === 'links' || step.kind === 'leaving' ? 'done' : 'cancelled';
}

function isOwn(event: SyntheticEvent<HTMLDialogElement>): boolean {
  return event.target === event.currentTarget;
}

const ActionDialog = ({
  adminId,
  start,
  notFoundMessage,
  withoutMail,
  send,
  onFinish,
}: ActionDialogProps) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const finishedRef = useRef(false);
  const confirmedRef = useRef(false);
  const titleId = useId();
  const [step, setStep] = useState<Step>(() => firstStep(start));
  const [pending, setPending] = useState(start.kind === 'send');
  const [failure, setFailure] = useState<FailureDescription | null>(null);
  const countdown = useRetryCountdown();

  useEffect(() => {
    const element = dialogRef.current;
    if (element !== null && !element.open) element.showModal();
    if (step.kind !== 'leaving') headingRef.current?.focus();
  }, [step.kind]);

  const finish = (end: DialogEnd): void => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onFinish(end);
  };

  const fail = (result: Extract<ActionResult, { kind: 'failed' }>): void => {
    if (needsPassword(result.failure) && !confirmedRef.current) {
      setStep({ kind: 'password' });
      return;
    }
    const reaction = reactionTo(result.failure, notFoundMessage, [], withoutMail);
    if (reaction.kind === 'sign-in') return finish('signed-out');
    if (reaction.kind === 'reload') return reloadDocument();
    if (start.kind === 'send' && !needsPassword(result.failure)) {
      finish('cancelled');
      start.handBack(result.failure);
      return;
    }
    setFailure(reaction.description);
    if (reaction.description.retryAfterSeconds !== null)
      countdown.start(reaction.description.retryAfterSeconds);
    if (confirmedRef.current) setStep({ kind: 'failed' });
  };

  const run = useGuardedSubmit(async () => {
    if (finishedRef.current) return;
    setPending(true);
    setFailure(null);
    const result = await send();
    setPending(false);
    if (result.kind === 'done') finish('done');
    else if (result.kind === 'links') setStep({ kind: 'links', entries: result.entries });
    else fail(result);
  });

  const sendOnOpen = useEffectEvent(() => {
    if (start.kind === 'send') void run();
  });

  useEffect(() => {
    sendOnOpen();
  }, []);

  const confirmAndRetry = async (): Promise<void> => {
    confirmedRef.current = true;
    await run();
  };

  const dismiss = (): void => {
    if (step.kind === 'links' && linksOf(step.entries).length > 0)
      setStep({ ...step, kind: 'leaving' });
    else if (step.kind === 'leaving') setStep({ ...step, kind: 'links' });
    else finish(endOf(step));
  };

  const onEscape = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    if (!event.repeat && !pending) dismiss();
  });

  useEffect(() => {
    document.addEventListener('keydown', onEscape);
    return () => document.removeEventListener('keydown', onEscape);
  }, []);

  const onCancel = (event: SyntheticEvent<HTMLDialogElement>): void => {
    if (!isOwn(event)) return;
    event.preventDefault();
    if (!pending) dismiss();
  };

  const onClose = (event: SyntheticEvent<HTMLDialogElement>): void => {
    if (!isOwn(event)) return;
    if (pending) dialogRef.current?.showModal();
    else finish(endOf(step));
  };

  const body = (): ReactNode => {
    switch (step.kind) {
      case 'confirm':
        return start.kind === 'confirm' ? (
          <ConfirmStep
            confirmation={start.confirmation}
            failure={failure}
            pending={pending}
            waiting={countdown.waiting}
            onConfirm={() => void run()}
            onCancel={() => finish('cancelled')}
          />
        ) : null;
      case 'sending':
        return start.kind === 'send' ? <p>{start.pendingLabel}</p> : null;
      case 'password':
        return (
          <PasswordStep
            adminId={adminId}
            onConfirmed={confirmAndRetry}
            onCancel={() => finish('unchanged')}
            onSignedOut={() => finish('signed-out')}
          />
        );
      case 'failed':
        return (
          <>
            <FailureNotice failure={failure} />
            <div className="dialog-actions">
              <button
                type="button"
                className="button secondary"
                onClick={() => finish('cancelled')}
              >
                Cerrar
              </button>
            </div>
          </>
        );
      case 'links':
      case 'leaving':
        return (
          <LinksStep
            entries={step.entries}
            leaving={step.kind === 'leaving'}
            onDone={dismiss}
            onStay={() => setStep({ ...step, kind: 'links' })}
            onLeave={() => finish('done')}
          />
        );
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="admin-action form-dialog"
      aria-labelledby={titleId}
      onCancel={onCancel}
      onClose={onClose}
    >
      <div className="dialog-content">
        <h2 id={titleId} ref={headingRef} tabIndex={-1}>
          {titleOf(step, start.title)}
        </h2>
        {body()}
      </div>
    </dialog>
  );
};

export default ActionDialog;
