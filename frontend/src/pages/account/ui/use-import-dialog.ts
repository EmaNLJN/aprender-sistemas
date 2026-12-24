import { useEffect, useLayoutEffect, type RefObject } from 'react';

interface ImportDialog {
  readonly dialogRef: RefObject<HTMLDialogElement | null>;
  readonly titleRef: RefObject<HTMLHeadingElement | null>;
  readonly messageRef: RefObject<HTMLDivElement | null>;
  // Which screen of the dialog is on: the focus moves when it changes.
  readonly step: string;
  readonly isOpen: boolean;
  readonly isQuiet: boolean;
}

const useImportDialog = ({
  dialogRef,
  titleRef,
  messageRef,
  step,
  isOpen,
  isQuiet,
}: ImportDialog): void => {
  // The dialog leaves by being removed, which does not give the focus back by itself.
  useLayoutEffect(() => {
    if (!isOpen) return undefined;
    const opener = document.activeElement;
    return () => {
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, [isOpen]);

  // The sign-in dialog below takes every Escape at the document: this one listens before it.
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent): void => {
      const dialog = dialogRef.current;
      if (event.key !== 'Escape' || dialog?.contains(event.target as Node) !== true) return;
      event.preventDefault();
      dialog.close();
    };
    window.addEventListener('keydown', closeOnEscape, { capture: true });
    return () => window.removeEventListener('keydown', closeOnEscape, { capture: true });
  }, [dialogRef]);

  useEffect(() => {
    const element = dialogRef.current;
    // A quiet result is open by its attribute: show() and showModal() would both move the focus.
    if (element === null || isQuiet) return;
    if (!element.open) element.showModal();
    const asking = step === 'offer' || step === 'confirm';
    (asking ? titleRef : messageRef).current?.focus();
  }, [step, isQuiet, dialogRef, titleRef, messageRef]);
};

export default useImportDialog;
