import { useLayoutEffect, useRef, type ReactNode } from 'react';

interface AccessDialogProps {
  readonly children: ReactNode;
}

const AccessDialog = ({ children }: AccessDialogProps) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const element = dialogRef.current;
    const opener = document.activeElement;
    if (element !== null && !element.open) element.showModal();
    return () => {
      element?.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);
  return (
    <dialog
      ref={dialogRef}
      className="access-dialog"
      aria-label="Ingresá al taller"
      onClose={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.showModal();
      }}
      onCancel={(event) => {
        if (event.target === event.currentTarget) event.preventDefault();
      }}
    >
      <div className="dialog-content">{children}</div>
    </dialog>
  );
};

export default AccessDialog;
