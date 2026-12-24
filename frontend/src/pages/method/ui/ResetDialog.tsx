import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { ProgressBackup } from '../../../features/progress-backup';

type ResetResult = Awaited<ReturnType<ProgressBackup['resetAll']>>;

interface ResetDialogProps {
  onConfirm(): Promise<ResetResult>;
  onDone(notice: string): void;
  onClose(): void;
}

const ResetDialog = ({ onConfirm, onDone, onClose }: ResetDialogProps) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialogRef.current;
    if (element !== null && !element.open) element.showModal();
    return () => element?.close();
  }, []);
  const confirm = async (): Promise<void> => {
    const outcome = await onConfirm();
    if ('refusal' in outcome) return;
    dialogRef.current?.close();
    onDone(outcome.notice);
  };
  return createPortal(
    <dialog id="confirm-dialog" aria-labelledby="confirm-title" ref={dialogRef} onClose={onClose}>
      <div className="dialog-content">
        <h2 id="confirm-title">¿Borrar tu progreso?</h2>
        <p>
          Se borrarán los pasos, favoritos, notas, campaña, talleres de Sistemas y ejercicios del
          laboratorio de ambos lenguajes en este navegador. Podés exportarlos antes.
        </p>
        <div className="dialog-actions">
          <button
            className="button secondary"
            id="cancel-reset"
            onClick={() => dialogRef.current?.close()}
          >
            Conservar mi avance
          </button>
          <button className="button danger" id="confirm-reset" onClick={() => void confirm()}>
            Borrar todo
          </button>
        </div>
      </div>
    </dialog>,
    document.body,
  );
};

export default ResetDialog;
