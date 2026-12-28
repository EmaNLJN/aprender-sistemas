import { useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

export interface Confirmation {
  title: string;
  message: string;
  returnFocus: HTMLElement | null;
  onConfirm: () => void;
}

interface ConfirmDialogProps {
  confirmation: Confirmation;
  onDone: () => void;
}

const ConfirmDialog = ({ confirmation, onDone }: ConfirmDialogProps) => {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  const keep = () => {
    dialogRef.current?.close();
    onDone();
    confirmation.returnFocus?.focus();
  };

  const proceed = () => {
    dialogRef.current?.close();
    onDone();
    confirmation.onConfirm();
  };

  return createPortal(
    <dialog
      id="lab-confirm-dialog"
      className="exercise-dialog"
      aria-labelledby="lab-confirm-title"
      ref={dialogRef}
      onClose={onDone}
    >
      <div className="dialog-content">
        <h2 id="lab-confirm-title">{confirmation.title}</h2>
        <p>{confirmation.message}</p>
        <div className="dialog-actions">
          <button className="button secondary" onClick={keep}>
            Conservar mi código
          </button>
          <button className="button" onClick={proceed}>
            Continuar
          </button>
        </div>
      </div>
    </dialog>,
    document.body,
  );
};

export default ConfirmDialog;
