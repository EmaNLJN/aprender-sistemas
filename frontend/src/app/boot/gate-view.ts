import type { ContentFailureKind } from '../../shared/api/content';
import type { GateView } from './content-gate';

const GENERAL_DETAIL =
  'El contenido del taller no se pudo cargar. Tu progreso sigue guardado en este navegador. Revisá tu conexión y probá de nuevo.';
const VERSION_DETAIL =
  'El contenido del taller se está actualizando. Tu progreso sigue guardado en este navegador. Probá de nuevo en unos segundos.';
const ACCESS_DETAIL =
  'Tu cuenta no puede ver el contenido del taller. Si creés que es un error, consultá con quien administra el taller.';

export const LOADING_MARKUP =
  '<section class="empty-state" data-content-gate="loading"><p role="status">Cargando el contenido del taller…</p></section>';

function detailOf(kind: ContentFailureKind): string {
  if (kind === 'version') return VERSION_DETAIL;
  if (kind === 'access') return ACCESS_DETAIL;
  return GENERAL_DETAIL;
}

export function failureMarkup(kind: ContentFailureKind): string {
  return (
    `<section class="empty-state" data-content-gate="failed" data-failure="${kind}">` +
    '<h2>No se pudo cargar el contenido</h2>' +
    `<p role="alert">${detailOf(kind)}</p>` +
    '<button class="button" id="content-retry" type="button">Reintentar</button>' +
    '</section>'
  );
}

export function createGateView(): GateView {
  const render = (markup: string): HTMLElement | null => {
    const main = document.getElementById('main');
    if (main) main.innerHTML = markup;
    return main;
  };
  return {
    showLoading() {
      const hadFocus = document.activeElement?.id === 'content-retry';
      const main = render(LOADING_MARKUP);
      if (hadFocus) main?.focus();
    },
    showFailure(failure, retry) {
      render(failureMarkup(failure.kind));
      const button = document.getElementById('content-retry');
      button?.addEventListener('click', retry);
      button?.focus();
    },
    clear() {
      render('');
    },
  };
}
