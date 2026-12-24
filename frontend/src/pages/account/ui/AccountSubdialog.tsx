import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';

interface AccountSubdialogProps {
  readonly title: string;
  readonly children: ReactNode;
  readonly busy?: boolean;
  readonly describedBy?: string;
  onClose(): void;
}

const AccountSubdialog = ({
  title,
  children,
  busy = false,
  describedBy,
  onClose,
}: AccountSubdialogProps) => {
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
      aria-describedby={describedBy}
      onCancel={(event) => {
        event.stopPropagation();
        if (busy) event.preventDefault();
      }}
      onClose={(event) => {
        event.stopPropagation();
        if (leavingRef.current) return;
        // The browser may close it past a prevented cancel: the answer on its way still needs it.
        if (busy) event.currentTarget.showModal();
        else onClose();
      }}
    >
      <div className="dialog-content">
        <div className="dialog-top">
          <h2 id={titleId}>{title}</h2>
          <button
            type="button"
            className="close-dialog"
            aria-label="Cerrar"
            disabled={busy}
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
