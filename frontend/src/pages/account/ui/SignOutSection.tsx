import { useStore } from 'zustand';
import { useProgressSync, type ProgressSync } from '../../../features/progress-sync';
import { signOutFailureMessages, type SignOutPhase } from '../../../features/sign-in';
import { ServerError, type FailureDescription } from '../../../shared/ui/form';
import { SENDING_CHANGES } from './account-texts';
import AccountProgressLine from './AccountProgressLine';
import SignOutQuestion from './SignOutQuestion';
import useSignOut from './use-sign-out';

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

function buttonLabel(phase: SignOutPhase | null, failure: FailureDescription | null): string {
  if (phase === 'sending') return SENDING_CHANGES;
  if (phase === 'leaving') return 'Saliendo…';
  return failure === null ? 'Salir' : 'Reintentar';
}

const SignOutSection = ({ userId, reloadDocument }: SignOutSectionProps) => {
  const sync = useProgressSync();
  const { phase, failure, waiting, buttonRef, leave, question, answer, download } = useSignOut({
    userId,
    sync,
    reloadDocument,
  });
  const offerReload = failure?.offerReload === true;
  return (
    <div className="account-sign-out">
      {sync === null ? null : <AccountProgressLine sync={sync} />}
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
          ref={buttonRef}
          className="button dark"
          type="button"
          disabled={phase !== null || waiting}
          onClick={() => void leave()}
        >
          {buttonLabel(phase, failure)}
        </button>
      )}
      {question === null ? null : (
        <SignOutQuestion question={question} onAnswer={answer} onDownload={download} />
      )}
    </div>
  );
};

export default SignOutSection;
