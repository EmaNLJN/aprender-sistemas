import { useEffect } from 'react';
import { AccessGate, accessRequests } from '../../features/sign-in';
import { AccountMenu } from '../../pages/account';
import { ApiClientContext, type ApiClient } from '../../shared/api/http';
import { reloadDocument } from '../../shared/lib/reload-document';
import { readAccessToken } from '../boot/access-tokens';
import AdminDialog from './AdminDialog';
import { setShellInert } from './shell-inertness';

interface AccountRootProps {
  readonly client: ApiClient;
  readonly entryHost: HTMLElement;
}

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
  return (
    <ApiClientContext value={client}>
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
    </ApiClientContext>
  );
};

export default AccountRoot;
