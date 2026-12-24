import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';

interface AccountSubdialogProps {
  readonly title: string;
  readonly children: ReactNode;
  onClose(): void;
}

const AccountSubdialog = ({ title, children, onClose }: AccountSubdialogProps) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const leavingRef = useRef(false);
  const titleId = useId();
  useLayoutEffect(() => {
    const element = dialogRef.current;
    const opener = document.activeElement;
    if (element !== null && !element.open) element.showModal();
    return () => {
      // A modal dialog keeps the rest inert: it closes before the opener can take the focus back.
      leavingRef.current = true;
      element?.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);
  return (
    <dialog
      ref={dialogRef}
      className="account-subdialog"
      aria-labelledby={titleId}
      onCancel={(event) => event.stopPropagation()}
      onClose={(event) => {
        event.stopPropagation();
        if (!leavingRef.current) onClose();
      }}
    >
      <div className="dialog-content">
        <div className="dialog-top">
          <h2 id={titleId}>{title}</h2>
          <button
            type="button"
            className="close-dialog"
            aria-label="Cerrar"
            onClick={() => dialogRef.current?.close()}
          >
            ×
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
};

export default AccountSubdialog;
