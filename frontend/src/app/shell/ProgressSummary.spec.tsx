import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import ProgressSummary from './ProgressSummary';
import type { RouteSummary } from './shell-state';

const SUMMARY: RouteSummary = {
  language: 'rust',
  done: 1,
  total: 12,
  percent: 8,
  keptInBrowser: true,
};

function openSummary(summary: RouteSummary | null, onExport = () => undefined) {
  render(
    <ProgressSummary
      summary={summary}
      accountStatus={summary === null ? null : <span>Sincronizado con tu cuenta</span>}
      onExport={onExport}
    />,
  );
}

describe('the progress summary', () => {
  it('says how far the route is, where it is kept and how the account goes', () => {
    openSummary(SUMMARY);

    expect(screen.getByText('Tu recorrido de Rust')).toBeInTheDocument();
    expect(screen.getByText('1 de 12')).toBeInTheDocument();
    const bar = screen.getByRole('progressbar', { name: 'Pasos completados' });
    expect(bar).toHaveProperty('value', 1);
    expect(bar).toHaveProperty('max', 12);
    expect(screen.getByText('Guardado en este navegador')).toBeInTheDocument();
    expect(screen.getByText('Sincronizado con tu cuenta')).toBeInTheDocument();
  });

  it('asks to export when the browser does not keep the progress', () => {
    openSummary({ ...SUMMARY, keptInBrowser: false });

    expect(screen.getByText('Exportá para conservar tu avance')).toBeInTheDocument();
  });

  it('draws no progress before the content, with the account line empty for real', () => {
    openSummary(null);

    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(document.querySelector('#account-status:empty')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Exportar mi progreso' })).toBeInTheDocument();
  });

  it('exports on the click of the button', () => {
    const onExport = vi.fn();
    openSummary(SUMMARY, onExport);

    fireEvent.click(screen.getByRole('button', { name: 'Exportar mi progreso' }));

    expect(onExport).toHaveBeenCalledTimes(1);
  });
});
