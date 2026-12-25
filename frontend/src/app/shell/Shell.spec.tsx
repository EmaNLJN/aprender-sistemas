import { render } from '@testing-library/react';
import { createRef, type ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import Shell from './Shell';

function shell(
  page: ReactNode,
  refs = { entry: createRef<HTMLDivElement>(), notices: createRef<HTMLDivElement>() },
) {
  return (
    <Shell
      sidebar={<aside className="sidebar" />}
      languageSwitch={<div className="language-switch" />}
      sessionStatus={null}
      accountEntryRef={refs.entry}
      noticesRef={refs.notices}
    >
      {page}
    </Shell>
  );
}

describe('the shell', () => {
  it('draws the frame of the page, with its empty regions empty for real', () => {
    const { container } = render(shell(null));

    expect(container.innerHTML).toBe(
      '<a class="skip-link" href="#main">Ir al contenido</a>' +
        '<div class="app-shell">' +
        '<aside class="sidebar"></aside>' +
        '<div class="workspace">' +
        '<header class="topbar"><span class="topbar-label">APRENDER ES CONSTRUIR</span><div class="topbar-actions"><div class="language-switch"></div><div class="account-entry" id="account-entry"></div></div></header>' +
        '<div class="session-status" id="session-status" tabindex="-1"></div>' +
        '<div class="content-copy-notice" id="content-copy-notice"></div>' +
        '<div class="sync-notices" id="sync-notices" aria-live="polite"></div>' +
        '<main id="main" tabindex="-1"></main>' +
        '<footer class="main-footer"><span>Hecho para la curiosidad, no para correr.</span><span>Recursos revisados · 02 OCT 2026</span></footer>' +
        '</div></div>',
    );
  });

  it('draws the page inside main', () => {
    render(shell(<h1>Atlas</h1>));

    expect(document.querySelector('#main')?.innerHTML).toBe('<h1>Atlas</h1>');
  });

  it('hands out the hosts of the account and keeps what others write in its regions', () => {
    const refs = { entry: createRef<HTMLDivElement>(), notices: createRef<HTMLDivElement>() };
    const { rerender } = render(shell(null, refs));
    expect(refs.entry.current?.id).toBe('account-entry');
    expect(refs.notices.current?.id).toBe('sync-notices');
    const copyNotice = document.getElementById('content-copy-notice')!;
    copyNotice.setAttribute('role', 'status');
    copyNotice.innerHTML = '<p>copia</p>';

    rerender(shell(<h1>Método</h1>, refs));

    expect(document.getElementById('content-copy-notice')).toBe(copyNotice);
    expect(copyNotice).toHaveAttribute('role', 'status');
    expect(copyNotice.innerHTML).toBe('<p>copia</p>');
  });
});
