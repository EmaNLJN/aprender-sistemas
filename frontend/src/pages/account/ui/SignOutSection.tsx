import { useEffect } from 'react';
import { useStore } from 'zustand';
import { useProgressSync, type ProgressSync } from '../../../features/progress-sync';
import {
  signOutFailureMessages,
  useOtherAccountExit,
  type SignOutPhase,
} from '../../../features/sign-in';
import { ServerError, type FailureDescription } from '../../../shared/ui/form';
import { useSignOutContext } from '../model/sign-out-context';
import { SENDING_CHANGES } from './account-texts';
import AccountProgressLine from './AccountProgressLine';

const SAVED_NOTE =
  'Al salir, enviamos tus cambios a tu cuenta y borramos de este navegador lo que guardó.';
const UNSAVED_NOTE =
  'Al salir, enviamos tus cambios a tu cuenta. En este navegador no queda nada guardado.';

const SignOutNote = ({ sync }: { readonly sync: ProgressSync }) => {
  const saves = useStore(sync.state, (state) => state.mode === 'browser');
  return saves ? SAVED_NOTE : UNSAVED_NOTE;
};

function buttonLabel(phase: SignOutPhase | null, failure: FailureDescription | null): string {
  if (phase === 'sending') return SENDING_CHANGES;
  if (phase === 'leaving') return 'Saliendo…';
  return failure === null ? 'Salir' : 'Reintentar';
}

const SignOutSection = () => {
  const sync = useProgressSync();
  const { phase, failure, waiting, buttonRef, leave, forgetFailure } = useSignOutContext();
  // «Salir» only offers to reload when the session is of another account.
  const leaveForOtherAccount = useOtherAccountExit();
  // A failure is told once: it goes with «Tu cuenta», as it did when it lived in here.
  useEffect(() => forgetFailure, [forgetFailure]);
  const offerReload = failure?.offerReload === true;
  return (
    <div className="account-sign-out">
      {sync === null ? null : <AccountProgressLine sync={sync} />}
      <p className="form-hint">{sync === null ? SAVED_NOTE : <SignOutNote sync={sync} />}</p>
      <ServerError messages={failure === null ? [] : signOutFailureMessages(failure)} takeFocus>
        {offerReload ? (
          <button className="button secondary" type="button" onClick={leaveForOtherAccount}>
            Recargar
          </button>
        ) : null}
      </ServerError>
      {offerReload ? null : (
        <button
          ref={buttonRef}
          className="button dark"
          type="button"
          disabled={phase !== null || waiting}
          onClick={() => void leave()}
        >
          {buttonLabel(phase, failure)}
        </button>
      )}
    </div>
  );
};

export default SignOutSection;
