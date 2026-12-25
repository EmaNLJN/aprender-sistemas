import { useEffect, useId, useRef, type ReactNode, type RefObject } from 'react';

interface BlockingDialogProps {
  readonly title: string;
  readonly description: ReactNode;
  readonly actions: ReactNode;
  readonly safeActionRef: RefObject<HTMLButtonElement | null>;
}

function openOn(dialog: HTMLDialogElement | null, safeAction: HTMLButtonElement | null): void {
  if (dialog === null || dialog.open) return;
  dialog.showModal();
  safeAction?.focus();
}

// A modal that only its own buttons end: neither Esc nor the browser closes it.
const BlockingDialog = ({ title, description, actions, safeActionRef }: BlockingDialogProps) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const mountedRef = useRef(true);
  const titleId = useId();
  const descriptionId = useId();
  useEffect(() => {
    mountedRef.current = true;
    const element = dialogRef.current;
    openOn(element, safeActionRef.current);
    return () => {
      mountedRef.current = false;
      element?.close();
    };
  }, [safeActionRef]);
  return (
    <dialog
      ref={dialogRef}
      className="sync-dialog"
      role="alertdialog"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
      // Chromium closes a dialog after a few Escapes even if its cancel is prevented.
      onClose={(event) => {
        event.stopPropagation();
        if (mountedRef.current) openOn(dialogRef.current, safeActionRef.current);
      }}
    >
      <div className="dialog-content">
        <h2 id={titleId}>{title}</h2>
        <div id={descriptionId}>{description}</div>
        <div className="dialog-actions">{actions}</div>
      </div>
    </dialog>
  );
};

export default BlockingDialog;
