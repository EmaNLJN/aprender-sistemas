import { useCallback } from 'react';
import { useApiClient } from '../../../shared/api/http';
import { getOverview } from '../api/usage-endpoints';
import useStatsRequest from '../lib/use-stats-request';
import OverviewReport from './OverviewReport';
import PeriodForm from './PeriodForm';
import { usePeriod } from './period-context';
import RequestState from './RequestState';

interface OverviewViewProps {
  readonly ownId: number;
}

const OverviewView = ({ ownId }: OverviewViewProps) => {
  const client = useApiClient();
  const { period } = usePeriod();
  const load = useCallback(
    (signal: AbortSignal) => getOverview(client, period, signal),
    [client, period],
  );
  const request = useStatsRequest(load, ownId);
  return (
    <div className="usage-view">
      <h3>Resumen</h3>
      <PeriodForm shown={request.data?.period ?? null} withGranularity failure={request.failure} />
      <RequestState
        request={request}
        lead="No pudimos cargar el resumen."
        loadingText="Cargando el resumen…"
      />
      {request.data === null ? null : (
        <OverviewReport stats={request.data} busy={request.loading} />
      )}
    </div>
  );
};

export default OverviewView;
