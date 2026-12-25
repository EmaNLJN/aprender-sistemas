import { useRef } from 'react';
import BlockingDialog from './BlockingDialog';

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
  const downloadRef = useRef<HTMLButtonElement>(null);
  return (
    <BlockingDialog
      title="Cambiaste de cuenta"
      description={<p>{lossText(lost)}</p>}
      safeActionRef={downloadRef}
      actions={
        <>
          <button ref={downloadRef} type="button" className="button dark" onClick={onDownload}>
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
