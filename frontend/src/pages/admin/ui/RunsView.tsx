import { useCallback, useRef, useState } from 'react';
import { useApiClient } from '../../../shared/api/http';
import { getQueue, listRuns } from '../api/usage-endpoints';
import useListFocus from '../lib/use-list-focus';
import useRunsPages from '../lib/use-runs-pages';
import useStatsRequest from '../lib/use-stats-request';
import type { RunFilters } from '../model/usage-types';
import QueuePanel from './QueuePanel';
import RunFiltersForm from './RunFiltersForm';
import RunsList from './RunsList';

interface RunsViewProps {
  readonly ownId: number;
}

const EVERY_RUN: RunFilters = { status: '', exercise: '', since: '' };

const RunsView = ({ ownId }: RunsViewProps) => {
  const client = useApiClient();
  const [filters, setFilters] = useState(EVERY_RUN);
  const loadQueue = useCallback((signal: AbortSignal) => getQueue(client, signal), [client]);
  const queue = useStatsRequest(loadQueue, ownId);
  const loadRuns = useCallback(
    (cursor: string | null, signal: AbortSignal) => listRuns(client, filters, cursor, signal),
    [client, filters],
  );
  const runs = useRunsPages(loadRuns, ownId);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const focus = useListFocus(titleRef, queue.returns + runs.returns);
  const filtered = Object.values(filters).some((value) => value !== '');
  return (
    <div className="usage-view" {...focus}>
      <h3 ref={titleRef} tabIndex={-1}>
        Ejecuciones
      </h3>
      <QueuePanel queue={queue} />
      <RunFiltersForm filters={filters} failure={runs.failure} onChange={setFilters} />
      <RunsList
        runs={runs}
        title="Ejecuciones, de la más nueva a la más vieja"
        lead="No pudimos cargar las ejecuciones."
        emptyText={
          filtered ? 'No hay ejecuciones con esos filtros.' : 'Todavía no hay ejecuciones.'
        }
      />
    </div>
  );
};

export default RunsView;
