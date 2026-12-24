import { useState } from 'react';
import { useStore } from 'zustand';
import { useProgressSync, type ProgressSync } from '../../../features/progress-sync';
import { signOut, signOutFailureMessages, useSignOutProgress } from '../../../features/sign-in';
import { forgetContentCopy } from '../../../shared/api/content';
import { useApiClient } from '../../../shared/api/http';
import {
  ServerError,
  describeFailure,
  useGuardedSubmit,
  useRetryCountdown,
  type FailureDescription,
} from '../../../shared/ui/form';

interface SignOutSectionProps {
  readonly userId: number;
  reloadDocument(): void;
}

const SAVED_NOTE =
  'Al salir, enviamos tus cambios a tu cuenta y borramos de este navegador lo que guardó.';
const UNSAVED_NOTE =
  'Al salir, enviamos tus cambios a tu cuenta. En este navegador no queda nada guardado.';

const SignOutNote = ({ sync }: { readonly sync: ProgressSync }) => {
  const saves = useStore(sync.state, (state) => state.mode === 'browser');
  return saves ? SAVED_NOTE : UNSAVED_NOTE;
};

function buttonLabel(pending: boolean, failure: FailureDescription | null): string {
  if (pending) return 'Saliendo…';
  return failure === null ? 'Salir' : 'Reintentar';
}

const SignOutSection = ({ userId, reloadDocument }: SignOutSectionProps) => {
  const client = useApiClient();
  const progress = useSignOutProgress();
  const sync = useProgressSync();
  const countdown = useRetryCountdown();
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<FailureDescription | null>(null);
  const leave = useGuardedSubmit(async () => {
    setPending(true);
    setFailure(null);
    const outcome = await signOut({
      client,
      userId,
      forgetContentCopy,
      progress: progress ?? undefined,
    });
    if (outcome.kind === 'signed-out') {
      reloadDocument();
      return;
    }
    if (outcome.kind === 'stayed') {
      setPending(false);
      return;
    }
    const description = describeFailure(outcome.failure, []);
    setPending(false);
    setFailure(description);
    if (description.retryAfterSeconds !== null) countdown.start(description.retryAfterSeconds);
  });
  const offerReload = failure?.offerReload === true;
  return (
    <div className="account-sign-out">
      <p className="form-hint">{sync === null ? SAVED_NOTE : <SignOutNote sync={sync} />}</p>
      <ServerError messages={failure === null ? [] : signOutFailureMessages(failure)} takeFocus>
        {offerReload ? (
          <button className="button secondary" type="button" onClick={reloadDocument}>
            Recargar
          </button>
        ) : null}
      </ServerError>
      {offerReload ? null : (
        <button
          className="button dark"
          type="button"
          disabled={pending || countdown.waiting}
          onClick={() => void leave()}
        >
          {buttonLabel(pending, failure)}
        </button>
      )}
    </div>
  );
};

export default SignOutSection;
