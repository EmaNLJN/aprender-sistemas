import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import Sidebar from './Sidebar';
import type { RouteSummary } from './shell-state';

const SUMMARY: RouteSummary = {
  language: 'rust',
  done: 1,
  total: 12,
  percent: 8,
  keptInBrowser: true,
};
const ACCOUNT_LINE = <span>Sincronizado con tu cuenta</span>;

function sidebar(summary: RouteSummary | null, onExport = () => undefined) {
  return (
    <Sidebar
      view={summary === null ? null : 'atlas'}
      counts={summary === null ? {} : { sistemas: 25 }}
      summary={summary}
      accountStatus={summary === null ? null : ACCOUNT_LINE}
      onExport={onExport}
    />
  );
}

const bottom = () => document.querySelector('.sidebar-bottom')!;

describe('the sidebar', () => {
  it('draws the brand and the tagline around the menu', () => {
    render(sidebar(SUMMARY));

    expect(screen.getByRole('complementary')).toHaveClass('sidebar');
    expect(screen.getByRole('link', { name: 'Taller, inicio' }).outerHTML).toBe(
      '<a class="brand" href="#recorrido" aria-label="Taller, inicio"><span class="brand-mark" aria-hidden="true">[t]</span> taller<span class="brand-dot">.</span></a>',
    );
    expect(document.querySelector('.sidebar-tagline')?.innerHTML).toBe(
      'Un poco cada día.<br>Más profundo cada vez.',
    );
    expect([...document.querySelector('.sidebar')!.children].map((child) => child.tagName)).toEqual(
      ['A', 'P', 'NAV', 'DIV'],
    );
    expect(screen.getByRole('link', { current: 'page' })).toHaveTextContent('Atlas del lenguaje');
    expect(screen.getByRole('link', { name: 'Sistemas 25' })).toBeInTheDocument();
  });

  it('draws the progress, the storage line, the account and the export, in that order', () => {
    render(sidebar(SUMMARY));

    expect(bottom().innerHTML).toBe(
      '<div class="sidebar-progress"><div class="small-label">RECORRIDO GUIADO · <span id="sidebar-language">RUST</span></div><div class="progress-caption"><strong id="sidebar-completed">1 de 12</strong><span id="sidebar-percent">8%</span></div><progress id="sidebar-progress" value="1" max="12" aria-label="Pasos completados"></progress></div>' +
        '<div class="save-status"><span class="status-dot" aria-hidden="true"></span><span id="save-label">Guardado en este navegador</span></div>' +
        '<div id="account-status"><span>Sincronizado con tu cuenta</span></div>' +
        '<button class="text-button export-button" id="export-progress">Exportar mi progreso <span aria-hidden="true">↗</span></button>' +
        '<p class="sidebar-footnote">A tu ritmo. Sin rachas que mantener.</p>',
    );
  });

  it('asks to export when the browser does not keep the progress', () => {
    render(sidebar({ ...SUMMARY, keptInBrowser: false }));

    expect(document.getElementById('save-label')).toHaveTextContent(
      'Exportá para conservar tu avance',
    );
  });

  it('draws no progress before the content, with the account line empty for real', () => {
    render(sidebar(null));

    expect(document.querySelector('.sidebar-progress')).toBeNull();
    expect(document.querySelector('.save-status')).toBeNull();
    expect(document.querySelector('#account-status:empty')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Exportar mi progreso' })).toBeInTheDocument();
  });

  it('exports on the click of the button', () => {
    const onExport = vi.fn();
    render(sidebar(SUMMARY, onExport));

    fireEvent.click(screen.getByRole('button', { name: 'Exportar mi progreso' }));

    expect(onExport).toHaveBeenCalledTimes(1);
  });
});
