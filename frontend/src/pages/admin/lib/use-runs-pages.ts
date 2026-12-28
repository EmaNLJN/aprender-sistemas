import { useCallback, useState } from 'react';
import type { AdminOutcome } from '../model/types';
import type { RunsPage } from '../model/usage-types';
import useStatsRequest, { type StatsRequest, type StatsRequestOptions } from './use-stats-request';

export type RunsLoader = (
  cursor: string | null,
  signal: AbortSignal,
) => Promise<AdminOutcome<RunsPage>>;

export interface RunsPages extends StatsRequest<RunsPage> {
  readonly first: boolean;
  older(): void;
  newest(): void;
}

interface Position {
  readonly load: RunsLoader;
  readonly cursor: string | null;
}

const useRunsPages = (
  load: RunsLoader,
  ownId: number,
  options?: StatsRequestOptions,
): RunsPages => {
  const [position, setPosition] = useState<Position>({ load, cursor: null });
  const cursor = position.load === load ? position.cursor : null;
  const pageLoad = useCallback((signal: AbortSignal) => load(cursor, signal), [load, cursor]);
  const request = useStatsRequest(pageLoad, ownId, options);
  const nextCursor = request.data?.nextCursor ?? null;
  return {
    ...request,
    first: cursor === null,
    older: () => {
      if (nextCursor !== null) setPosition({ load, cursor: nextCursor });
    },
    newest: () => setPosition({ load, cursor: null }),
  };
};

export default useRunsPages;
