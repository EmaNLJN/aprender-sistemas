export interface BootFailureOptions {
  readonly forgetContentCopy: () => Promise<void>;
  readonly reloadDocument: () => void;
}

const RELOAD_ID = 'boot-reload';

const FAILURE_MARKUP =
  '<section class="empty-state" data-boot="failed">' +
  '<h2>No se pudo abrir el taller</h2>' +
  '<p role="alert">Tu progreso sigue guardado en este navegador. Recargá la página y, si sigue igual, avisale a quien administra el taller.</p>' +
  `<button class="button" id="${RELOAD_ID}" type="button">Recargar</button>` +
  '</section>';

// The views failed on the content they got, which may be a damaged copy: without it, the reload
// asks the server for the content again.
export async function showBootFailure({
  forgetContentCopy,
  reloadDocument,
}: BootFailureOptions): Promise<void> {
  await forgetContentCopy();
  const main = document.getElementById('main');
  if (main === null) return;
  main.innerHTML = FAILURE_MARKUP;
  const button = document.getElementById(RELOAD_ID);
  button?.addEventListener('click', reloadDocument);
  button?.focus();
}
