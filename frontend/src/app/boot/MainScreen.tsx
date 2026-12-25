import { useStore } from 'zustand';
import type { ContentFailureKind } from '../../shared/api/content';
import { BOOT_RELOAD_ID, CONTENT_RETRY_ID, bootScreens } from './boot-screens';

const GENERAL_DETAIL =
  'El contenido del taller no se pudo cargar. Tu progreso sigue guardado en este navegador. Revisá tu conexión y probá de nuevo.';
const DETAILS: Partial<Record<ContentFailureKind, string>> = {
  version:
    'El contenido del taller se está actualizando. Tu progreso sigue guardado en este navegador. Probá de nuevo en unos segundos.',
  access:
    'Tu cuenta no puede ver el contenido del taller. Si creés que es un error, consultá con quien administra el taller.',
};

const MainScreen = () => {
  const screen = useStore(bootScreens, (state) => state.main);
  switch (screen.kind) {
    case 'none':
      return null;
    case 'loading-content':
      return (
        <section className="empty-state" data-content-gate="loading">
          <p role="status">Cargando el contenido del taller…</p>
        </section>
      );
    case 'loading-progress':
      return (
        <section className="empty-state" data-progress-stage="loading">
          <p role="status">Cargando tu progreso…</p>
        </section>
      );
    case 'content-failed':
      return (
        <section className="empty-state" data-content-gate="failed" data-failure={screen.failure}>
          <h2>No se pudo cargar el contenido</h2>
          <p role="alert">{DETAILS[screen.failure] ?? GENERAL_DETAIL}</p>
          <button className="button" id={CONTENT_RETRY_ID} type="button" onClick={screen.retry}>
            Reintentar
          </button>
        </section>
      );
    case 'boot-failed':
      return (
        <section className="empty-state" data-boot="failed">
          <h2>No se pudo abrir el taller</h2>
          <p role="alert">
            Tu progreso sigue guardado en este navegador. Recargá la página y, si sigue igual,
            avisale a quien administra el taller.
          </p>
          <button className="button" id={BOOT_RELOAD_ID} type="button" onClick={screen.reload}>
            Recargar
          </button>
        </section>
      );
  }
};

export default MainScreen;
