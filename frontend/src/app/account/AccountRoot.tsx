import { useEffect } from 'react';
import { ProgressSyncContext } from '../../features/progress-sync';
import { AccessGate, SignOutProgressContext, accessRequests } from '../../features/sign-in';
import { AccountMenu, ImportQuestionDialog, SharedComputerContext } from '../../pages/account';
import { ApiClientContext, type ApiClient } from '../../shared/api/http';
import { reloadDocument } from '../../shared/lib/reload-document';
import { readAccessToken } from '../boot/access-tokens';
import { appProgressSync } from '../progress-sync/app-progress-sync';
import { createSignOutPort } from '../progress-sync/sign-out-port';
import AdminDialog from './AdminDialog';
import { appSharedComputer } from './shared-computer';
import { setShellInert } from './shell-inertness';

interface AccountRootProps {
  readonly client: ApiClient;
  readonly entryHost: HTMLElement;
}

const signOutPort = createSignOutPort();

const AccountRoot = ({ client, entryHost }: AccountRootProps) => {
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
  return (
    <SignOutProgressContext value={signOutPort}>
      <ProgressSyncContext value={progressSync}>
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
          <ImportQuestionDialog reloadDocument={reloadDocument} />
        </ApiClientContext>
      </ProgressSyncContext>
    </SignOutProgressContext>
  );
};

export default AccountRoot;
