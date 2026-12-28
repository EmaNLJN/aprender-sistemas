import { useEffect, useId, useRef, type ReactNode } from 'react';

interface BlockingDialogProps {
  readonly title: string;
  readonly description: ReactNode;
  readonly actions: ReactNode;
}

// A modal that only its own buttons end: neither Esc nor the browser closes it. It opens by itself,
// so it starts on its title: no key on its way to the page presses a button.
const BlockingDialog = ({ title, description, actions }: BlockingDialogProps) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const mountedRef = useRef(true);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  useEffect(() => {
    mountedRef.current = true;
    const element = dialogRef.current;
    element?.showModal();
    titleRef.current?.focus();
    return () => {
      mountedRef.current = false;
      element?.close();
    };
  }, []);
  return (
    <dialog
      ref={dialogRef}
      className="sync-dialog form-dialog"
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
        if (!mountedRef.current) return;
        event.currentTarget.showModal();
        titleRef.current?.focus();
      }}
    >
      <div className="dialog-content">
        <h2 ref={titleRef} id={titleId} tabIndex={-1}>
          {title}
        </h2>
        <div id={descriptionId}>{description}</div>
        <div className="dialog-actions">{actions}</div>
      </div>
    </dialog>
  );
};

export default BlockingDialog;
