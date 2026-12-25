import { useStore } from 'zustand';
import { selectReadyAccount, sessionStore } from '../../entities/session';
import { AccountMismatchDialog } from '../../features/progress-sync';
import { AccessGate, accessRequests, requestSignIn } from '../../features/sign-in';
import { AccountMenu, ImportQuestionDialog } from '../../pages/account';
import { reloadDocument } from '../../shared/lib/reload-document';
import { appProgressSync, reloadLeavingAccount } from '../progress-sync/app-progress-sync';
import AccountChangedNotice from './AccountChangedNotice';
import AdminDialog from './AdminDialog';
import { leaveForOtherAccount } from './other-account-exit';
import { setShellInert } from './shell-inertness';
import SyncNotices from './SyncNotices';

interface AccountRootProps {
  readonly entryHost: HTMLElement;
  readonly noticeHost: HTMLElement;
}

const AccountRoot = ({ entryHost, noticeHost }: AccountRootProps) => {
  const progressSync = appProgressSync();
  // Opened without the server there is none, and an answer to the question could not be kept.
  const hasAccount = useStore(sessionStore, (state) => selectReadyAccount(state) !== null);
  return (
    <>
      <AccessGate
        requests={accessRequests}
        setShellInert={setShellInert}
        reloadDocument={reloadDocument}
      />
      <AccountMenu
        entryHost={entryHost}
        administration={AdminDialog}
        reloadDocument={reloadDocument}
      />
      {hasAccount ? <ImportQuestionDialog reloadDocument={reloadDocument} /> : null}
      <AccountMismatchDialog sync={progressSync} reloadDocument={reloadLeavingAccount} />
      <SyncNotices
        sync={progressSync}
        noticeHost={noticeHost}
        requestSignIn={requestSignIn}
        reloadDocument={reloadDocument}
        leaveForOtherAccount={leaveForOtherAccount}
      />
      <AccountChangedNotice />
    </>
  );
};

export default AccountRoot;
