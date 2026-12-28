import { render } from '@testing-library/react';
import { createRef, type ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import Shell from './Shell';

function shell(page: ReactNode, noticesRef = createRef<HTMLDivElement>()) {
  return (
    <Shell
      view="atlas"
      topBar={<header />}
      sessionStatus={null}
      progressSummary={<div>Tu recorrido</div>}
      noticesRef={noticesRef}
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
        '<div class="app-shell" data-view="atlas">' +
        '<header></header>' +
        '<div class="session-status" id="session-status" tabindex="-1"></div>' +
        '<div class="content-copy-notice" id="content-copy-notice"></div>' +
        '<div class="sync-notices" id="sync-notices" aria-live="polite"></div>' +
        '<main id="main" tabindex="-1"></main>' +
        '<footer class="main-footer"><div>Tu recorrido</div><p class="footer-lines"><span>Hecho para la curiosidad, no para correr.</span><span>Recursos revisados · 02 OCT 2026</span></p></footer>' +
        '</div>',
    );
  });

  it('draws the page inside main', () => {
    render(shell(<h1>Atlas</h1>));

    expect(document.querySelector('#main')?.innerHTML).toBe('<h1>Atlas</h1>');
  });

  it('hands out the host of the notices and keeps what others write in its regions', () => {
    const notices = createRef<HTMLDivElement>();
    const { rerender } = render(shell(null, notices));
    expect(notices.current?.id).toBe('sync-notices');
    const copyNotice = document.getElementById('content-copy-notice')!;
    copyNotice.setAttribute('role', 'status');
    copyNotice.innerHTML = '<p>copia</p>';

    rerender(shell(<h1>Método</h1>, notices));

    expect(document.getElementById('content-copy-notice')).toBe(copyNotice);
    expect(copyNotice).toHaveAttribute('role', 'status');
    expect(copyNotice.innerHTML).toBe('<p>copia</p>');
  });
});
