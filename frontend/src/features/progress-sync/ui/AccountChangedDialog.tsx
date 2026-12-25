import { useId } from 'react';
import BlockingDialog from './BlockingDialog';
import { UNSENT_COPY_HINT } from './unsent-copy-hint';

interface AccountChangedDialogProps {
  readonly lost: number;
  onDownload(): void;
  onContinue(): void;
}

function lossText(lost: number): string {
  if (lost === 1) {
    return 'La cuenta anterior tiene 1 cambio en esta pestaña que no llegó a enviarse, y se pierde al recargar. Si lo querés, descargá una copia antes.';
  }
  return `La cuenta anterior tiene ${lost} cambios en esta pestaña que no llegaron a enviarse, y se pierden al recargar. Si los querés, descargá una copia antes.`;
}

const AccountChangedDialog = ({ lost, onDownload, onContinue }: AccountChangedDialogProps) => {
  const hintId = useId();
  return (
    <BlockingDialog
      title="Cambiaste de cuenta"
      description={
        <>
          <p>{lossText(lost)}</p>
          <p id={hintId}>{UNSENT_COPY_HINT}</p>
        </>
      }
      actions={
        <>
          <button
            type="button"
            className="button dark"
            aria-describedby={hintId}
            onClick={onDownload}
          >
            Descargar lo que no se envió
          </button>
          <button type="button" className="button secondary" onClick={onContinue}>
            Seguir
          </button>
        </>
      }
    />
  );
};

export default AccountChangedDialog;
