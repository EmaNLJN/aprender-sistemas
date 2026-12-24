import { escapeHtml } from '../../shared/lib/escape-html';
import { formatLongDate } from '../../shared/lib/format-long-date';

export const COPY_NOTICE_ID = 'content-copy-notice';

export function copyNoticeText(confirmedAt: string, timeZone?: string): string {
  return (
    'No se pudo traer el contenido del servidor del taller. ' +
    `Estás usando la copia que guardó este navegador, que estaba al día el ${formatLongDate(confirmedAt, timeZone)}. ` +
    'Tu progreso sigue guardado en este navegador. Recargá la página más tarde para traer el contenido al día.'
  );
}

export function showCopyNotice(confirmedAt: string): void {
  const host = document.getElementById(COPY_NOTICE_ID);
  if (host === null) return;
  host.setAttribute('role', 'status');
  requestAnimationFrame(() => {
    host.innerHTML = `<p>${escapeHtml(copyNoticeText(confirmedAt))}</p>`;
  });
}
