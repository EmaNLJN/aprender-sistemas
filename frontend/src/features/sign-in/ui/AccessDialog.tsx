import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';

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
  // Chromium closes a dialog after a few Escapes even if its cancel is prevented; the key is not.
  // It is captured so that a dialog behind this one does not take it as its own.
  useEffect(() => {
    const keepEscape = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      const inner = dialogRef.current?.querySelector('dialog[open]') ?? null;
      if (inner === null) event.preventDefault();
    };
    document.addEventListener('keydown', keepEscape, { capture: true });
    return () => document.removeEventListener('keydown', keepEscape, { capture: true });
  }, []);
  return (
    <dialog
      ref={dialogRef}
      className="access-dialog form-dialog"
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
