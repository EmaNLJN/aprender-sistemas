import { useState } from 'react';
import { useStore } from 'zustand';
import { downloadJsonFile } from '../../../shared/lib/download-file';
import { tabStorageAnswers } from '../../../shared/lib/reload-document';
import type { ProgressSync, StorageMode } from '../model/types';
import EpochNotice from './EpochNotice';
import SyncNoticeItem from './SyncNoticeItem';
import { activeNotices } from './sync-notices';

interface SyncNoticeStripProps {
  readonly sync: ProgressSync;
  onSignIn(): void;
  reloadDocument(): void;
}

const OUTDATED = 'Esta pestaña quedó vieja. Recargá la página para seguir sincronizando.';
const MINUTE_MS = 60_000;

function expiredText(mode: StorageMode, unsentCount: number): string {
  if (mode === 'browser')
    return 'Tu sesión venció. Tus cambios quedan en este navegador y llegan a tu cuenta cuando vuelvas a ingresar.';
  if (unsentCount === 0)
    return 'Tu sesión venció. Ingresá para que lo que hagas llegue a tu cuenta.';
  return 'Tu sesión venció. Tus cambios viven sólo en esta pestaña: ingresá antes de cerrarla.';
}

function outdatedText(lost: number): string {
  if (lost === 0) return OUTDATED;
  if (lost === 1) return `${OUTDATED} Al recargar se pierde 1 cambio que no se envió.`;
  return `${OUTDATED} Al recargar se pierden ${lost} cambios que no se enviaron.`;
}

function rejectedText(count: number, mode: StorageMode): string {
  const place = mode === 'browser' ? 'este navegador' : 'esta pestaña';
  if (count === 1)
    return `1 cambio no se pudo guardar en tu cuenta. Por ahora sigue en ${place}, pero puede perderse. Si se repite, avisale a quien administra el taller.`;
  return `${count} cambios no se pudieron guardar en tu cuenta. Por ahora siguen en ${place}, pero pueden perderse. Si se repite, avisale a quien administra el taller.`;
}

function clockText(skewMs: number): string {
  const minutes = Math.round(Math.abs(skewMs) / MINUTE_MS);
  const direction = skewMs > 0 ? 'adelantado' : 'atrasado';
  return `El reloj de este dispositivo está ${minutes} minutos ${direction}. Tus cambios se guardan igual, pero pueden perder contra los de otro dispositivo. Corregí la fecha y la hora del dispositivo.`;
}

const OutdatedNotice = ({
  sync,
  reloadDocument,
}: Pick<SyncNoticeStripProps, 'sync' | 'reloadDocument'>) => {
  const lostOnUnload = useStore(sync.state, (state) => state.lostOnUnload);
  // What D1c keeps in memory goes to the storage of the tab, which a reload does not empty.
  const lost = tabStorageAnswers() ? 0 : lostOnUnload;
  const download = (): void => {
    const file = sync.downloadUnsent();
    if (file !== null) downloadJsonFile(file);
  };
  return (
    <SyncNoticeItem text={outdatedText(lost)}>
      {lost > 0 ? (
        <button type="button" className="button dark small" onClick={download}>
          Descargar lo que no se envió
        </button>
      ) : null}
      <button type="button" className="button secondary small" onClick={reloadDocument}>
        Recargar
      </button>
    </SyncNoticeItem>
  );
};

const SyncNoticeStrip = ({ sync, onSignIn, reloadDocument }: SyncNoticeStripProps) => {
  const status = useStore(sync.state, (state) => state.status);
  const mode = useStore(sync.state, (state) => state.mode);
  const unsentCount = useStore(sync.state, (state) => state.unsentCount);
  const epochChange = useStore(sync.state, (state) => state.epochChange);
  const rejectedCount = useStore(sync.state, (state) => state.rejectedCount);
  const acknowledged = useStore(sync.state, (state) => state.acknowledgedRejections);
  const clockSkewMs = useStore(sync.state, (state) => state.clockSkewMs);
  const [clockDismissed, setClockDismissed] = useState(false);
  const notices = activeNotices({
    status,
    epochChange,
    rejectedCount,
    acknowledgedRejections: acknowledged,
    clockSkewMs,
    clockDismissed,
  });
  return (
    <>
      {notices.includes('outdated') ? (
        <OutdatedNotice sync={sync} reloadDocument={reloadDocument} />
      ) : null}
      {notices.includes('signed-out') ? (
        <SyncNoticeItem text={expiredText(mode, unsentCount)}>
          <button type="button" className="button dark small" onClick={onSignIn}>
            Ingresar
          </button>
        </SyncNoticeItem>
      ) : null}
      {notices.includes('epoch') && epochChange !== null ? (
        <EpochNotice sync={sync} change={epochChange} />
      ) : null}
      {notices.includes('rejected') ? (
        <SyncNoticeItem text={rejectedText(rejectedCount - acknowledged, mode)}>
          <button
            type="button"
            className="button secondary small"
            onClick={() => sync.acknowledgeRejected()}
          >
            Entendido
          </button>
        </SyncNoticeItem>
      ) : null}
      {notices.includes('clock') && clockSkewMs !== null ? (
        <SyncNoticeItem text={clockText(clockSkewMs)}>
          <button
            type="button"
            className="button secondary small"
            onClick={() => setClockDismissed(true)}
          >
            Entendido
          </button>
        </SyncNoticeItem>
      ) : null}
    </>
  );
};

export default SyncNoticeStrip;
