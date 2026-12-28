import type { StatsRequest } from '../lib/use-stats-request';
import {
  NO_DATA,
  formatClock,
  formatCount,
  formatElapsed,
  formatSeconds,
} from '../model/usage-format';
import { REJECTIONS_NOTE, reasonLabel } from '../model/usage-labels';
import type { QueueLastDay, QueueNow, QueueStats } from '../model/usage-types';
import Figures, { type FigureItem } from './Figures';
import RequestState from './RequestState';
import StatsTable from './StatsTable';

interface QueuePanelProps {
  readonly queue: StatsRequest<QueueStats>;
}

function nowItems(now: QueueNow): FigureItem[] {
  const oldest = now.oldestQueuedSeconds;
  return [
    { label: 'En cola', value: formatCount(now.queued) },
    { label: 'Corriendo', value: formatCount(now.running) },
    { label: 'Espera más vieja', value: oldest === null ? NO_DATA : formatElapsed(oldest) },
    { label: 'Tope de la cola', value: formatCount(now.maxWaiting) },
    { label: 'Lugares del sandbox', value: formatCount(now.slots) },
  ];
}

function lastDayItems(lastDay: QueueLastDay): FigureItem[] {
  return [
    { label: 'Terminadas', value: formatCount(lastDay.finished) },
    {
      label: 'Espera hasta empezar (mediana · p95)',
      value: `${formatSeconds(lastDay.waitMs.p50)} · ${formatSeconds(lastDay.waitMs.p95)}`,
    },
    {
      label: 'Duración (mediana · p95)',
      value: `${formatSeconds(lastDay.durationMs.p50)} · ${formatSeconds(lastDay.durationMs.p95)}`,
    },
  ];
}

const QueuePanel = ({ queue }: QueuePanelProps) => {
  const busy = queue.loading || queue.waiting;
  return (
    <div className="usage-block">
      <div className="admin-filters">
        <button
          type="button"
          className="button secondary"
          aria-disabled={busy}
          onClick={() => {
            if (!busy) queue.reload();
          }}
        >
          Actualizar
        </button>
        {queue.data === null ? null : (
          <p className="usage-note" role="status">
            {`Actualizada a las ${formatClock(queue.data.generatedAt)}.`}
          </p>
        )}
      </div>
      <RequestState
        request={queue}
        lead="No pudimos cargar la cola."
        loadingText="Cargando la cola…"
      />
      {queue.data === null ? null : (
        <>
          <Figures title="Ahora" items={nowItems(queue.data.now)} />
          <Figures title="Últimas 24 horas" items={lastDayItems(queue.data.lastDay)} />
          <StatsTable
            title="Fallas del sandbox, por motivo"
            rows={queue.data.lastDay.infraErrors}
            rowKey={(row) => row.reason ?? ''}
            rowHeader={{ header: 'Motivo', cell: (row) => reasonLabel(row.reason) }}
            columns={[{ header: 'Ejecuciones', cell: (row) => formatCount(row.runs) }]}
          />
        </>
      )}
      <p className="usage-note">{REJECTIONS_NOTE}</p>
    </div>
  );
};

export default QueuePanel;
