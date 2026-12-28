import { useCallback, useEffect, useRef, useState } from 'react';
import type { ApiFailure } from '../../../shared/api/http';
import { useOtherAccountExit } from '../../../features/sign-in';
import { useRetryCountdown } from '../../../shared/ui/form';
import type { AdminOutcome, ListPage } from '../model/types';
import { recoverSession } from './recover-session';

export type LoadPage<Q, T> = (query: Q, signal: AbortSignal) => Promise<AdminOutcome<ListPage<T>>>;

export interface PagedList<Q, T> {
  readonly query: Q;
  readonly page: ListPage<T> | null;
  readonly failure: ApiFailure | null;
  readonly loading: boolean;
  readonly waiting: boolean;
  readonly returns: number;
  search(query: Q): void;
  reload(): void;
  replace(item: T): void;
  remove(id: number): void;
}

interface Settled<Q, T> {
  readonly query: Q;
  readonly attempt: number;
  readonly outcome: AdminOutcome<ListPage<T>>;
}

interface Paged {
  readonly page: number;
}

interface Identified {
  readonly id: number;
}

function pastTheEnd(page: ListPage<unknown>, requested: number): boolean {
  return page.items.length === 0 && requested > 1 && page.meta.lastPage < requested;
}

function withItems<Q, T>(
  settled: Settled<Q, T> | null,
  change: (items: readonly T[]) => readonly T[],
) {
  if (settled === null || !settled.outcome.ok) return settled;
  const page = settled.outcome.value;
  return {
    ...settled,
    outcome: { ok: true as const, value: { ...page, items: change(page.items) } },
  };
}

const usePagedList = <Q extends Paged, T extends Identified>(
  load: LoadPage<Q, T>,
  initialQuery: Q,
  ownId: number,
): PagedList<Q, T> => {
  const [query, setQuery] = useState(initialQuery);
  const [attempt, setAttempt] = useState(0);
  const [returns, setReturns] = useState(0);
  const [settled, setSettled] = useState<Settled<Q, T> | null>(null);
  const inFlightRef = useRef(false);
  const { waiting, start, stop } = useRetryCountdown();
  const leaveForOtherAccount = useOtherAccountExit();

  const reload = useCallback(() => setAttempt((count) => count + 1), []);
  const onSignedInAgain = useCallback(() => {
    reload();
    setReturns((count) => count + 1);
  }, [reload]);

  useEffect(() => {
    const controller = new AbortController();
    inFlightRef.current = true;
    void load(query, controller.signal).then((outcome) => {
      if (controller.signal.aborted) return;
      if (outcome.ok && pastTheEnd(outcome.value, query.page)) {
        setQuery({ ...query, page: outcome.value.meta.lastPage });
        return;
      }
      inFlightRef.current = false;
      setSettled({ query, attempt, outcome });
      stop();
      if (
        outcome.ok ||
        recoverSession(outcome.failure, ownId, onSignedInAgain, leaveForOtherAccount)
      )
        return;
      const { failure } = outcome;
      if (failure.kind === 'response' && failure.retryAfterSeconds !== null)
        start(failure.retryAfterSeconds);
    });
    return () => controller.abort();
  }, [load, query, attempt, ownId, start, stop, onSignedInAgain, leaveForOtherAccount]);

  const replace = useCallback(
    (item: T) => {
      setSettled((current) =>
        withItems(current, (items) => items.map((each) => (each.id === item.id ? item : each))),
      );
      if (inFlightRef.current) reload();
    },
    [reload],
  );
  const remove = useCallback((id: number) => {
    setSettled((current) => withItems(current, (items) => items.filter((each) => each.id !== id)));
  }, []);

  const current = settled !== null && settled.query === query && settled.attempt === attempt;
  const outcome = settled?.outcome ?? null;
  return {
    query,
    page: outcome !== null && outcome.ok ? outcome.value : null,
    failure: current && outcome !== null && !outcome.ok ? outcome.failure : null,
    loading: !current,
    waiting,
    returns,
    search: (next) => setQuery({ ...next }),
    reload,
    replace,
    remove,
  };
};

export default usePagedList;
