import { formatLocalDateTime } from '../../../shared/lib/format-local-date-time';
import type { RunsPages } from '../lib/use-runs-pages';
import type { ContentTitles } from '../model/content-titles';
import { NO_DATA, formatMaybe, formatSeconds } from '../model/usage-format';
import { RUN_FIELDS } from '../model/stats-failure';
import { RUN_STATUS_LABELS, languageLabel, phaseLabel, reasonLabel } from '../model/usage-labels';
import type { RunRow } from '../model/usage-types';
import { useContentTitles } from './content-titles-context';
import { named } from './named';
import RequestState from './RequestState';
import StatsTable, { type StatsColumn } from './StatsTable';

interface RunsListProps {
  readonly runs: RunsPages;
  readonly title: string;
  readonly lead: string;
  readonly emptyText: string;
}

function yesNo(value: boolean | null): string {
  if (value === null) return NO_DATA;
  return value ? 'Sí' : 'No';
}

function instant(value: string | null): string {
  return value === null ? NO_DATA : formatLocalDateTime(value);
}

const ACCEPTED: StatsColumn<RunRow> = {
  header: 'Aceptada',
  cell: (run) => formatLocalDateTime(run.createdAt),
};

function runColumns(titles: ContentTitles): readonly StatsColumn<RunRow>[] {
  return [
    { header: 'Cuenta', cell: (run) => run.account.name },
    { header: 'Ejercicio', cell: (run) => named(titles.exercise(run.exerciseId), run.exerciseId) },
    { header: 'Lenguaje', cell: (run) => languageLabel(run.language) },
    { header: 'Estado', cell: (run) => RUN_STATUS_LABELS[run.status] },
    { header: 'Motivo', cell: (run) => (run.reason === null ? NO_DATA : reasonLabel(run.reason)) },
    {
      header: 'Fase',
      cell: (run) => (run.executorPhase === null ? NO_DATA : phaseLabel(run.executorPhase)),
    },
    { header: 'Código de salida', cell: (run) => formatMaybe(run.exitCode) },
    { header: 'Salida cortada', cell: (run) => yesNo(run.truncated) },
    { header: 'Compilación', cell: (run) => formatSeconds(run.compileMs) },
    { header: 'Ejecución', cell: (run) => formatSeconds(run.runMs) },
    { header: 'Empezó', cell: (run) => instant(run.startedAt) },
    { header: 'Terminó', cell: (run) => instant(run.finishedAt) },
    { header: 'Cancelación pedida', cell: (run) => yesNo(run.cancelRequested) },
  ];
}

const RunsList = ({ runs, title, lead, emptyText }: RunsListProps) => {
  const titles = useContentTitles();
  const page = runs.data;
  return (
    <div className="usage-block">
      <RequestState
        request={runs}
        lead={lead}
        loadingText="Cargando las ejecuciones…"
        fields={RUN_FIELDS}
      />
      {page === null ? null : (
        <>
          <p className="usage-note">
            {`El taller guarda las ejecuciones ${page.retentionDays} días: las anteriores ya no existen.`}
          </p>
          {page.runs.length === 0 ? (
            <p>{emptyText}</p>
          ) : (
            <StatsTable
              title={title}
              rows={page.runs}
              rowKey={(run) => run.id}
              rowHeader={ACCEPTED}
              columns={runColumns(titles)}
              busy={runs.loading}
            />
          )}
          {runs.first && page.nextCursor === null ? null : (
            <nav className="admin-pagination" aria-label="Páginas de las ejecuciones">
              {runs.first ? null : (
                <button type="button" className="button secondary small" onClick={runs.newest}>
                  Volver a las más nuevas
                </button>
              )}
              {page.nextCursor === null ? null : (
                <button
                  type="button"
                  className="button secondary small"
                  aria-disabled={runs.loading}
                  onClick={() => {
                    if (!runs.loading) runs.older();
                  }}
                >
                  Más viejas
                </button>
              )}
            </nav>
          )}
        </>
      )}
    </div>
  );
};

export default RunsList;
