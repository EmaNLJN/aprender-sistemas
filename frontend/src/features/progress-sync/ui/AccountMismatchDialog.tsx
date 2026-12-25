import { useId } from 'react';
import { useStore } from 'zustand';
import { downloadJsonFile } from '../../../shared/lib/download-file';
import type { ProgressSync } from '../model/types';
import BlockingDialog from './BlockingDialog';
import { UNSENT_COPY_HINT } from './unsent-copy-hint';

interface AccountMismatchDialogProps {
  readonly sync: ProgressSync;
  reloadDocument(): void;
}

const INTRO =
  'En este navegador se ingresó con otra cuenta. Para no mezclar el progreso, esta pestaña dejó de sincronizar. Recargala para seguir con la cuenta que tiene la sesión.';
const KEPT_IN_BROWSER =
  'Lo que esta pestaña no llegó a enviar queda en este navegador para la cuenta anterior: se envía cuando esa cuenta vuelva a ingresar acá, o vence en 30 días.';

function lossText(lost: number): string {
  if (lost === 1) {
    return 'Esta pestaña tiene 1 cambio que no llegó a enviarse, y se pierde al recargar. Si lo querés, descargá una copia antes.';
  }
  return `Esta pestaña tiene ${lost} cambios que no llegaron a enviarse, y se pierden al recargar. Si los querés, descargá una copia antes.`;
}

interface MismatchProps extends AccountMismatchDialogProps {
  readonly lost: number;
}

const Mismatch = ({ sync, lost, reloadDocument }: MismatchProps) => {
  const inBrowser = useStore(sync.state, (state) => state.mode === 'browser');
  const hintId = useId();
  const offersCopy = !inBrowser && lost > 0;
  const download = (): void => {
    const file = sync.downloadUnsent();
    if (file !== null) downloadJsonFile(file);
  };
  return (
    <BlockingDialog
      title="Esta pestaña quedó con otra cuenta"
      description={
        <>
          <p>{INTRO}</p>
          {inBrowser ? <p>{KEPT_IN_BROWSER}</p> : null}
          {offersCopy ? <p>{lossText(lost)}</p> : null}
          {offersCopy ? <p id={hintId}>{UNSENT_COPY_HINT}</p> : null}
        </>
      }
      actions={
        <>
          {offersCopy ? (
            <button
              type="button"
              className="button dark"
              aria-describedby={hintId}
              onClick={download}
            >
              Descargar lo que no se envió
            </button>
          ) : null}
          <button
            type="button"
            className={offersCopy ? 'button secondary' : 'button dark'}
            onClick={reloadDocument}
          >
            Recargar
          </button>
        </>
      }
    />
  );
};

const AccountMismatchDialog = ({ sync, reloadDocument }: AccountMismatchDialogProps) => {
  const hasOtherAccount = useStore(sync.state, (state) => state.accountMismatch);
  const lost = useStore(sync.state, (state) => state.lostOnUnload);
  if (!hasOtherAccount) return null;
  return <Mismatch sync={sync} lost={lost} reloadDocument={reloadDocument} />;
};

export default AccountMismatchDialog;
