import { useCallback, useEffect, useRef, useState } from 'react';
import { useApiClient } from '../../../shared/api/http';
import { getStudentDetail } from '../api/usage-endpoints';
import useListFocus from '../lib/use-list-focus';
import useStatsRequest from '../lib/use-stats-request';
import { isNotFound } from '../model/stats-failure';
import { ACCOUNT_USAGE_GONE, REGISTERED_NOTICE } from '../model/usage-labels';
import AccountRuns from './AccountRuns';
import AccountUsageReport from './AccountUsageReport';
import PeriodForm from './PeriodForm';
import { usePeriod } from './period-context';
import RequestState from './RequestState';

interface AccountUsageProps {
  readonly ownId: number;
  readonly userId: number;
  readonly name: string;
  readonly backLabel: string;
  onBack(stale: boolean): void;
}

const AccountUsage = ({ ownId, userId, name, backLabel, onBack }: AccountUsageProps) => {
  const client = useApiClient();
  const { period } = usePeriod();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [showRuns, setShowRuns] = useState(false);
  const load = useCallback(
    (signal: AbortSignal) => getStudentDetail(client, userId, period, signal),
    [client, userId, period],
  );
  // Each answer leaves a record of who looked: only the admin repeats it.
  const request = useStatsRequest(load, ownId, { repeatsAfterSignIn: false });
  const focus = useListFocus(titleRef, request.returns);
  const gone = request.failure !== null && isNotFound(request.failure);

  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  return (
    <div className="usage-view" {...focus}>
      <button type="button" className="button secondary" onClick={() => onBack(false)}>
        {backLabel}
      </button>
      <h3 ref={titleRef} tabIndex={-1}>{`Uso de ${name}`}</h3>
      <p className="usage-note">{REGISTERED_NOTICE}</p>
      {gone ? (
        <div className="admin-empty" role="alert">
          <p>{ACCOUNT_USAGE_GONE}</p>
          <button type="button" className="button secondary" onClick={() => onBack(true)}>
            Volver
          </button>
        </div>
      ) : (
        <>
          <PeriodForm
            shown={request.data?.period ?? null}
            withGranularity
            failure={request.failure}
          />
          <RequestState
            request={request}
            lead="No pudimos cargar el uso de esta cuenta."
            loadingText="Cargando el uso…"
          />
          {request.data === null ? null : (
            <AccountUsageReport stats={request.data} busy={request.loading} />
          )}
          {showRuns ? (
            <AccountRuns ownId={ownId} userId={userId} />
          ) : (
            <button type="button" className="button secondary" onClick={() => setShowRuns(true)}>
              Ver sus ejecuciones
            </button>
          )}
        </>
      )}
    </div>
  );
};

export default AccountUsage;
