import { createRoot } from 'react-dom/client';
import AccountRoot from './AccountRoot';
import { apiClient } from './api-client';
import { leaveForOtherAccount } from './other-account-exit';
import { provideOtherAccountExit } from './other-account-exit-slot';

let mounted = false;

export function mountAccountRoot(): void {
  if (mounted) return;
  const host = document.getElementById('account-root');
  const entryHost = document.getElementById('account-entry');
  const statusHost = document.getElementById('account-status');
  const noticeHost = document.getElementById('sync-notices');
  if (host === null || entryHost === null || statusHost === null || noticeHost === null) return;
  mounted = true;
  provideOtherAccountExit(leaveForOtherAccount);
  const root = createRoot(host, {
    onUncaughtError(error) {
      console.error('No se pudo mostrar la cuenta.', error);
    },
  });
  root.render(
    <AccountRoot
      client={apiClient}
      entryHost={entryHost}
      statusHost={statusHost}
      noticeHost={noticeHost}
    />,
  );
}
