export interface SessionView {
  showLoading(): void;
  clear(): void;
}

export const SESSION_LOADING_MARKUP =
  '<section class="empty-state" data-session-gate="loading"><p role="status">Conectando con el taller…</p></section>';

export function createSessionView(): SessionView {
  const render = (markup: string): void => {
    const host = document.getElementById('session-status');
    if (host) host.innerHTML = markup;
  };
  return {
    showLoading() {
      render(SESSION_LOADING_MARKUP);
    },
    clear() {
      render('');
    },
  };
}
