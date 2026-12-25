import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContentLoadError, type ContentFailureKind } from '../../shared/api/content';
import { bootScreens, gateView, progressView, sessionView, showBootFailed } from './boot-screens';
import MainScreen from './MainScreen';

const PROGRESS_STAYS = 'Tu progreso sigue guardado en este navegador.';
const GENERAL = `El contenido del taller no se pudo cargar. ${PROGRESS_STAYS} Revisá tu conexión y probá de nuevo.`;
const VERSION = `El contenido del taller se está actualizando. ${PROGRESS_STAYS} Probá de nuevo en unos segundos.`;
const ACCESS =
  'Tu cuenta no puede ver el contenido del taller. Si creés que es un error, consultá con quien administra el taller.';

const DETAILS: [ContentFailureKind, string][] = [
  ['network', GENERAL],
  ['status', GENERAL],
  ['timeout', GENERAL],
  ['body', GENERAL],
  ['missing', GENERAL],
  ['shape', GENERAL],
  ['version', VERSION],
  ['access', ACCESS],
];

const failed = (kind: ContentFailureKind, detail: string) =>
  `<section class="empty-state" data-content-gate="failed" data-failure="${kind}">` +
  `<h2>No se pudo cargar el contenido</h2><p role="alert">${detail}</p>` +
  '<button class="button" id="content-retry" type="button">Reintentar</button></section>';

function draw(): HTMLElement {
  render(
    <main id="main" tabIndex={-1}>
      <MainScreen />
    </main>,
  );
  return document.getElementById('main')!;
}

const retryButton = () => screen.getByRole('button', { name: 'Reintentar' });
const ignore = () => undefined;

describe('the screens of the boot', () => {
  beforeEach(() => {
    // The stages are not React: the screen has to be there when their call returns.
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', false);
    bootScreens.setState(bootScreens.getInitialState());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('draws nothing until a stage asks for a screen', () => {
    expect(draw().childNodes).toHaveLength(0);
    expect(bootScreens.getState()).toEqual({ connecting: false, main: { kind: 'none' } });
  });

  it('draws the wait of the content and clears it', () => {
    const main = draw();

    gateView.showLoading();
    expect(main.innerHTML).toBe(
      '<section class="empty-state" data-content-gate="loading"><p role="status">Cargando el contenido del taller…</p></section>',
    );

    gateView.clear();
    expect(main.childNodes).toHaveLength(0);
  });

  it.each(DETAILS)('says what a %s failure means and focuses «Reintentar»', (kind, detail) => {
    const main = draw();

    gateView.showFailure(new ContentLoadError(kind), ignore);

    expect(main.innerHTML).toBe(failed(kind, detail));
    expect(retryButton()).toHaveFocus();
  });

  it('calls the retry of the failure', () => {
    draw();
    const retry = vi.fn();
    gateView.showFailure(new ContentLoadError('network'), retry);

    fireEvent.click(retryButton());

    expect(retry).toHaveBeenCalledTimes(1);
  });

  it('keeps the focus in #main when a retry starts loading', () => {
    const main = draw();
    gateView.showFailure(new ContentLoadError('network'), ignore);

    gateView.showLoading();

    expect(main).toHaveFocus();
  });

  it('leaves the focus where it was when the first wait appears', () => {
    draw();

    gateView.showLoading();

    expect(document.body).toHaveFocus();
  });

  it('draws the wait of the progress and clears it', () => {
    const main = draw();

    progressView.showLoading();
    expect(main.innerHTML).toBe(
      '<section class="empty-state" data-progress-stage="loading"><p role="status">Cargando tu progreso…</p></section>',
    );

    progressView.clear();
    expect(main.childNodes).toHaveLength(0);
  });

  it('keeps the connection with the session apart from what main shows', () => {
    const main = draw();
    gateView.showLoading();

    sessionView.showLoading();
    expect(bootScreens.getState().connecting).toBe(true);
    expect(main).toHaveTextContent('Cargando el contenido del taller…');

    sessionView.clear();
    expect(bootScreens.getState().connecting).toBe(false);
    expect(main).toHaveTextContent('Cargando el contenido del taller…');
  });

  it('says the workshop could not open, focuses «Recargar» and reloads with it', () => {
    const main = draw();
    const reload = vi.fn();

    showBootFailed(reload);

    expect(main.innerHTML).toBe(
      '<section class="empty-state" data-boot="failed"><h2>No se pudo abrir el taller</h2>' +
        `<p role="alert">${PROGRESS_STAYS} Recargá la página y, si sigue igual, avisale a quien administra el taller.</p>` +
        '<button class="button" id="boot-reload" type="button">Recargar</button></section>',
    );
    const button = screen.getByRole('button', { name: 'Recargar' });
    expect(button).toHaveFocus();
    fireEvent.click(button);
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
