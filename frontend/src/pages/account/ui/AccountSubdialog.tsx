import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';

interface AccountSubdialogProps {
  readonly title: string;
  readonly children: ReactNode;
  readonly busy?: boolean;
  readonly describedBy?: string;
  // For a dialog that opens by itself: no key pressed on the way can then press one of its buttons.
  readonly startOnTitle?: boolean;
  onClose(): void;
}

const AccountSubdialog = ({
  title,
  children,
  busy = false,
  describedBy,
  startOnTitle = false,
  onClose,
}: AccountSubdialogProps) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const startOnTitleRef = useRef(startOnTitle);
  useLayoutEffect(() => {
    const element = dialogRef.current;
    const opener = document.activeElement;
    if (element !== null && !element.open) element.showModal();
    if (startOnTitleRef.current) titleRef.current?.focus();
    return () => {
      // A modal dialog keeps the rest inert: it closes before the opener can take the focus back.
      element?.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);
  // Chromium closes a dialog after a few Escapes even if its cancel is prevented; the key is not.
  // A layout effect lets the key go in the same commit that shows the answer, not after the paint.
  useLayoutEffect(() => {
    if (!busy) return undefined;
    const keepOpen = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') event.preventDefault();
    };
    document.addEventListener('keydown', keepOpen);
    return () => document.removeEventListener('keydown', keepOpen);
  }, [busy]);
  return (
    <dialog
      ref={dialogRef}
      className="account-subdialog form-dialog"
      aria-labelledby={titleId}
      aria-describedby={describedBy}
      onCancel={(event) => {
        event.stopPropagation();
        if (busy) event.preventDefault();
      }}
      onClose={(event) => {
        event.stopPropagation();
        // Any other way out, such as the back gesture: the answer on its way still needs it.
        if (busy) event.currentTarget.showModal();
        else onClose();
      }}
    >
      <div className="dialog-content">
        <div className="dialog-top">
          <h2 ref={titleRef} id={titleId} tabIndex={startOnTitle ? -1 : undefined}>
            {title}
          </h2>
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
