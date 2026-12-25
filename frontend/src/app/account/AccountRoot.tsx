import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useStore } from 'zustand';
import { selectReadyAccount, sessionStore } from '../../entities/session';
import {
  AccountMismatchDialog,
  AccountStatusLine,
  ProgressSyncContext,
} from '../../features/progress-sync';
import {
  AccessGate,
  OtherAccountExitContext,
  SignOutProgressContext,
  accessRequests,
  requestSignIn,
} from '../../features/sign-in';
import { AccountMenu, ImportQuestionDialog, SharedComputerContext } from '../../pages/account';
import { ApiClientContext, type ApiClient } from '../../shared/api/http';
import { reloadDocument } from '../../shared/lib/reload-document';
import { readAccessToken } from '../boot/access-tokens';
import { appProgressSync, reloadLeavingAccount } from '../progress-sync/app-progress-sync';
import { createSignOutPort } from '../progress-sync/sign-out-port';
import AccountChangedNotice from './AccountChangedNotice';
import AdminDialog from './AdminDialog';
import { leaveForOtherAccount } from './other-account-exit';
import { appSharedComputer } from './shared-computer';
import { setShellInert } from './shell-inertness';
import SyncNotices from './SyncNotices';

interface AccountRootProps {
  readonly client: ApiClient;
  readonly entryHost: HTMLElement;
  readonly statusHost: HTMLElement;
  readonly noticeHost: HTMLElement;
}

const signOutPort = createSignOutPort();

const AccountRoot = ({ client, entryHost, statusHost, noticeHost }: AccountRootProps) => {
  // The boot reads the token of a link only once: a link opened later needs a new document.
  useEffect(() => {
    const startAgainWithToken = (): void => {
      if (readAccessToken(window.location.hash) !== null) reloadDocument();
    };
    startAgainWithToken();
    window.addEventListener('hashchange', startAgainWithToken);
    return () => window.removeEventListener('hashchange', startAgainWithToken);
  }, []);
  const progressSync = appProgressSync();
  // Opened without the server there is none, and an answer to the question could not be kept.
  const hasAccount = useStore(sessionStore, (state) => selectReadyAccount(state) !== null);
  return (
    <SignOutProgressContext value={signOutPort}>
      <ProgressSyncContext value={progressSync}>
        <OtherAccountExitContext value={leaveForOtherAccount}>
          <ApiClientContext value={client}>
            <AccessGate
              requests={accessRequests}
              setShellInert={setShellInert}
              reloadDocument={reloadDocument}
            />
            <SharedComputerContext value={appSharedComputer()}>
              <AccountMenu
                entryHost={entryHost}
                administration={AdminDialog}
                reloadDocument={reloadDocument}
              />
            </SharedComputerContext>
            {hasAccount ? <ImportQuestionDialog reloadDocument={reloadDocument} /> : null}
            {createPortal(<AccountStatusLine sync={progressSync} />, statusHost)}
            <AccountMismatchDialog sync={progressSync} reloadDocument={reloadLeavingAccount} />
            <SyncNotices
              sync={progressSync}
              noticeHost={noticeHost}
              requestSignIn={requestSignIn}
              reloadDocument={reloadDocument}
              leaveForOtherAccount={leaveForOtherAccount}
            />
            <AccountChangedNotice />
          </ApiClientContext>
        </OtherAccountExitContext>
      </ProgressSyncContext>
    </SignOutProgressContext>
  );
};

export default AccountRoot;
