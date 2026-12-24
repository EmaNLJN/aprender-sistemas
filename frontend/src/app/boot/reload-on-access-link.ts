import { reloadDocument } from '../../shared/lib/reload-document';
import { readAccessToken } from './access-tokens';

// Without the server no account root listens for a link opened later, and the boot reads the token
// of a link only once: it needs a new document.
export function reloadOnAccessLink(): void {
  const startAgainWithToken = (): void => {
    if (readAccessToken(window.location.hash) !== null) reloadDocument();
  };
  startAgainWithToken();
  window.addEventListener('hashchange', startAgainWithToken);
}
