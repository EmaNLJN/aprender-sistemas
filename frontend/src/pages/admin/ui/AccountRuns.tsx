import { useCallback, useEffect, useId, useRef } from 'react';
import { useApiClient } from '../../../shared/api/http';
import { listAccountRuns } from '../api/usage-endpoints';
import useListFocus from '../lib/use-list-focus';
import useRunsPages from '../lib/use-runs-pages';
import RunsList from './RunsList';

interface AccountRunsProps {
  readonly ownId: number;
  readonly userId: number;
}

const TITLE = 'Sus ejecuciones de los últimos 14 días';

const AccountRuns = ({ ownId, userId }: AccountRunsProps) => {
  const client = useApiClient();
  const load = useCallback(
    (cursor: string | null, signal: AbortSignal) => listAccountRuns(client, userId, cursor, signal),
    [client, userId],
  );
  const runs = useRunsPages(load, ownId);
  const titleId = useId();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const focus = useListFocus(titleRef, runs.returns);

  // The button that opened it is gone.
  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  return (
    <div className="usage-block" {...focus}>
      <h4 id={titleId} ref={titleRef} tabIndex={-1}>
        {TITLE}
      </h4>
      <RunsList
        runs={runs}
        title={TITLE}
        headingId={titleId}
        lead="No pudimos cargar sus ejecuciones."
        emptyText="No tiene ejecuciones en los últimos 14 días."
      />
    </div>
  );
};

export default AccountRuns;
