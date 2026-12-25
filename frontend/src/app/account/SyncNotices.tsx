import { useState } from 'react';
import { createPortal } from 'react-dom';
import { sessionStore } from '../../entities/session';
import {
  AccountChangedDialog,
  SyncNoticeStrip,
  type ProgressSync,
  type UnsentFile,
} from '../../features/progress-sync';
import { reauthenticate, type RequestSignIn } from '../../features/sign-in';
import { downloadJsonFile } from '../../shared/lib/download-file';
import { useGuardedSubmit } from '../../shared/ui/form';
import { browserEnvironment } from '../progress-sync/app-progress-sync';
import { readRememberedAccount } from '../progress-sync/remembered-account';
import useNoticeFocus from './use-notice-focus';

interface SyncNoticesProps {
  readonly sync: ProgressSync;
  readonly noticeHost: HTMLElement;
  readonly requestSignIn: RequestSignIn;
  reloadDocument(): void;
  reloadLeavingAccount(): void;
}

// What the reload after signing in as someone else would lose, taken from the engine before it goes.
interface Left {
  readonly lost: number;
  readonly file: UnsentFile | null;
}

// The same account the progress stage opened: without an answer, the one the browser remembers.
function accountOfThisDocument(): number | null {
  return (
    sessionStore.getState().user?.id ?? readRememberedAccount(browserEnvironment.localStorage())
  );
}

const SyncNotices = ({
  sync,
  noticeHost,
  requestSignIn,
  reloadDocument,
  reloadLeavingAccount,
}: SyncNoticesProps) => {
  const [left, setLeft] = useState<Left | null>(null);
  useNoticeFocus(noticeHost);

  const leaveForTheOtherAccount = (): void => {
    const { mode, lostOnUnload, accountMismatch } = sync.state.getState();
    if (mode === 'browser' || lostOnUnload === 0) reloadLeavingAccount();
    // With the dialog of the other account already open, that one offers the copy.
    else if (accountMismatch === null) setLeft({ lost: lostOnUnload, file: sync.downloadUnsent() });
  };

  const signIn = useGuardedSubmit(async () => {
    // No account has the id 0: with none known, whoever signs in is another one.
    const expected = accountOfThisDocument() ?? 0;
    await reauthenticate(expected, { requestSignIn, reloadDocument: leaveForTheOtherAccount });
  });

  return (
    <>
      {createPortal(
        <SyncNoticeStrip
          sync={sync}
          onSignIn={() => void signIn()}
          reloadDocument={reloadDocument}
        />,
        noticeHost,
      )}
      {left === null ? null : (
        <AccountChangedDialog
          lost={left.lost}
          onDownload={() => {
            if (left.file !== null) downloadJsonFile(left.file);
          }}
          onContinue={reloadLeavingAccount}
        />
      )}
    </>
  );
};

export default SyncNotices;
