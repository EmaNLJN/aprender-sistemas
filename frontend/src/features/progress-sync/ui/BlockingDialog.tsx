import { useEffect, useId, useRef, type ReactNode } from 'react';

interface BlockingDialogProps {
  readonly title: string;
  readonly description: ReactNode;
  readonly actions: ReactNode;
}

// A modal that only its own buttons end: neither Esc nor the browser closes it. `showModal` starts
// on the first of them: the action that loses nothing goes first.
const BlockingDialog = ({ title, description, actions }: BlockingDialogProps) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const mountedRef = useRef(true);
  const titleId = useId();
  const descriptionId = useId();
  useEffect(() => {
    mountedRef.current = true;
    const element = dialogRef.current;
    element?.showModal();
    return () => {
      mountedRef.current = false;
      element?.close();
    };
  }, []);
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
        if (mountedRef.current) event.currentTarget.showModal();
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
