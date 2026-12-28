import { useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { useOtherAccountExit } from '../../../features/sign-in';
import { signInAgain } from '../lib/recover-session';
import { UNCHANGED } from '../model/react-to-failure';
import type { ActionResult, DialogEnd, DialogStart } from '../model/types';

export interface DialogRequest {
  readonly start: DialogStart;
  readonly notFoundMessage: string;
  readonly withoutMail?: string;
  send(): Promise<ActionResult>;
}

export interface OpenDialog extends DialogRequest {
  readonly opener: HTMLElement | null;
}

const useActionDialog = (
  ownId: number,
  fallback: RefObject<HTMLElement | null>,
  announce: (message: string) => void,
) => {
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const leaveForOtherAccount = useOtherAccountExit();

  const open = (request: DialogRequest, opener: HTMLElement | null): void => {
    announce('');
    setDialog((current) => current ?? { ...request, opener });
  };

  const finish = (end: DialogEnd): void => {
    const opener = dialog?.opener ?? null;
    // eslint-disable-next-line @eslint-react/dom-no-flush-sync -- the focus target has to be drawn before it takes the focus
    flushSync(() => {
      setDialog(null);
      if (end === 'unchanged' || end === 'signed-out') announce(UNCHANGED);
    });
    const target = opener?.isConnected === true ? opener : fallback.current;
    target?.focus();
    if (end !== 'signed-out') return;
    void signInAgain(ownId, leaveForOtherAccount).then((outcome) => {
      if (outcome === 'same-account') target?.focus();
    });
  };

  return { dialog, open, finish };
};

export default useActionDialog;
