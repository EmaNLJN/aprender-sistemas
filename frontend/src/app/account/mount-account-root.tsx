import { createRoot } from 'react-dom/client';
import AccountRoot from './AccountRoot';
import { apiClient } from './api-client';

let mounted = false;

export function mountAccountRoot(): void {
  if (mounted) return;
  const host = document.getElementById('account-root');
  const entryHost = document.getElementById('account-entry');
  const statusHost = document.getElementById('account-status');
  if (host === null || entryHost === null || statusHost === null) return;
  mounted = true;
  const root = createRoot(host, {
    onUncaughtError(error) {
      console.error('No se pudo mostrar la cuenta.', error);
    },
  });
  root.render(<AccountRoot client={apiClient} entryHost={entryHost} statusHost={statusHost} />);
}
