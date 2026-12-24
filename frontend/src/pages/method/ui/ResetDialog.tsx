import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import { createPortal } from 'react-dom';
import { useForm } from 'react-hook-form';
import type {
  ResetConfirmation,
  ResetOutcome,
  ResetRefusal,
} from '../../../features/progress-backup';
import useUnmountSignal from '../../../shared/lib/use-unmount-signal';
import {
  PasswordField,
  REQUIRED,
  ServerError,
  messagesOf,
  showFailure,
  useGuardedSubmit,
  useRetryCountdown,
} from '../../../shared/ui/form';
import type { RetryWait } from '../model/held-refusal';

interface ResetValues {
  password: string;
}

interface ResetDialogProps {
  readonly wait: RetryWait | null;
  onConfirm(confirmation: ResetConfirmation): Promise<ResetOutcome>;
  onDone(notice: string): void;
  onLeftBehind(outcome: ResetOutcome): void;
  onClose(): void;
  reloadDocument(): void;
}

const VISIBLE_FIELDS = ['password'] as const;

const ResetDialog = ({
  wait,
  onConfirm,
  onDone,
  onLeftBehind,
  onClose,
  reloadDocument,
}: ResetDialogProps) => {
  const unmountSignal = useUnmountSignal();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [offerReload, setOfferReload] = useState(false);
  // A refusal brought back on opening is announced, but the focus stays on the password.
  const [restored, setRestored] = useState(wait !== null);
  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    resetField,
    formState: { errors, isSubmitting },
  } = useForm<ResetValues>({ criteriaMode: 'all', defaultValues: { password: '' } });
  const { waiting, start: startWait } = useRetryCountdown();

  useEffect(() => {
    if (wait === null) return;
    startWait(wait.seconds);
    showFailure(
      setError,
      {
        fieldMessages: {},
        generalMessages: wait.messages,
        retryAfterSeconds: wait.seconds,
        offerReload: false,
        signedOut: false,
      },
      VISIBLE_FIELDS,
    );
  }, [wait, startWait, setError]);

  useEffect(() => {
    const element = dialogRef.current;
    if (element !== null && !element.open) element.showModal();
    setFocus('password');
    return () => element?.close();
  }, [setFocus]);

  // Chromium closes a dialog after a few Escapes even if its cancel is prevented; the key is not.
  // The disabled button drops the focus to body. A dialog opened on top keeps its own Escape.
  useEffect(() => {
    if (!isSubmitting) return undefined;
    const holdEscape = (event: KeyboardEvent): void => {
      const target = event.target;
      const aimsAtConfirmation =
        target === document.body ||
        (target instanceof Node && dialogRef.current?.contains(target) === true);
      if (event.key === 'Escape' && aimsAtConfirmation) event.preventDefault();
    };
    document.addEventListener('keydown', holdEscape, true);
    return () => document.removeEventListener('keydown', holdEscape, true);
  }, [isSubmitting]);

  const showRefusal = (refusal: ResetRefusal): void => {
    if (refusal.clearPassword) {
      resetField('password');
      setFocus('password');
    }
    setOfferReload(refusal.offerReload);
    showFailure(
      setError,
      {
        fieldMessages: { password: refusal.passwordMessages },
        generalMessages: refusal.generalMessages,
        retryAfterSeconds: refusal.retryAfterSeconds,
        offerReload: refusal.offerReload,
        signedOut: false,
      },
      VISIBLE_FIELDS,
    );
    startWait(refusal.retryAfterSeconds ?? 0);
  };

  const submit = useGuardedSubmit(async ({ password }: ResetValues) => {
    if (waiting) return;
    setOfferReload(false);
    setRestored(false);
    const signal = unmountSignal();
    const outcome = await onConfirm({ password, signal });
    if (signal.aborted) {
      onLeftBehind(outcome);
      return;
    }
    if ('refusal' in outcome) {
      showRefusal(outcome.refusal);
      return;
    }
    dialogRef.current?.close();
    onDone(outcome.notice);
  });

  const holdCancel = (event: SyntheticEvent<HTMLDialogElement>): void => {
    if (isSubmitting) event.preventDefault();
  };

  return createPortal(
    <dialog
      id="confirm-dialog"
      aria-labelledby="confirm-title"
      ref={dialogRef}
      onCancel={holdCancel}
      onClose={onClose}
    >
      <div className="dialog-content">
        <h2 id="confirm-title">¿Borrar tu progreso?</h2>
        <p>
          Se borrarán los pasos, favoritos, notas, campaña, talleres de Sistemas y ejercicios del
          laboratorio de ambos lenguajes en este navegador y en tu cuenta. Podés exportarlos antes.
        </p>
        <p>
          No se borran el historial de tus ejecuciones ni las copias que importaste: quedan en el
          servidor el tiempo que dice el aviso de privacidad. Para borrarlos, borrá tu cuenta desde
          «Tu cuenta».
        </p>
        <form noValidate onSubmit={(event) => void handleSubmit(submit)(event)}>
          <div className="form-stack">
            <ServerError
              messages={messagesOf(errors.root?.serverError)}
              takeFocus={!restored && errors.password === undefined}
            >
              {offerReload ? (
                <button className="button secondary" type="button" onClick={reloadDocument}>
                  Recargar
                </button>
              ) : null}
            </ServerError>
            <PasswordField
              required
              label="Tu contraseña"
              autoComplete="current-password"
              registration={register('password', { required: REQUIRED })}
              messages={messagesOf(errors.password)}
              readOnly={isSubmitting}
            />
          </div>
          <div className="dialog-actions">
            <button
              className="button secondary"
              id="cancel-reset"
              type="button"
              disabled={isSubmitting}
              onClick={() => dialogRef.current?.close()}
            >
              Conservar mi avance
            </button>
            <button
              className="button danger"
              id="confirm-reset"
              type="submit"
              disabled={isSubmitting || waiting}
            >
              {isSubmitting ? 'Borrando…' : 'Borrar todo'}
            </button>
          </div>
        </form>
      </div>
    </dialog>,
    document.body,
  );
};

export default ResetDialog;
