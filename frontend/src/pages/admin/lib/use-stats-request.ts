import { useCallback, useEffect, useState } from 'react';
import { useOtherAccountExit } from '../../../features/sign-in';
import type { ApiFailure } from '../../../shared/api/http';
import { useRetryCountdown } from '../../../shared/ui/form';
import type { AdminOutcome } from '../model/types';
import { recoverSession } from './recover-session';

export type StatsLoader<T> = (signal: AbortSignal) => Promise<AdminOutcome<T>>;

export interface StatsRequest<T> {
  readonly data: T | null;
  readonly failure: ApiFailure | null;
  readonly loading: boolean;
  readonly waiting: boolean;
  readonly returns: number;
  reload(): void;
}

interface Settled<T> {
  readonly load: StatsLoader<T>;
  readonly attempt: number;
  readonly outcome: AdminOutcome<T>;
}

function retryAfterOf(failure: ApiFailure): number | null {
  return failure.kind === 'response' ? failure.retryAfterSeconds : null;
}

const useStatsRequest = <T>(load: StatsLoader<T>, ownId: number): StatsRequest<T> => {
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<Settled<T> | null>(null);
  const [returns, setReturns] = useState(0);
  const { waiting, start, stop } = useRetryCountdown();
  const leaveForOtherAccount = useOtherAccountExit();
  const reload = useCallback(() => setAttempt((count) => count + 1), []);
  const onSignedInAgain = useCallback(() => {
    reload();
    setReturns((count) => count + 1);
  }, [reload]);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal).then((outcome) => {
      if (controller.signal.aborted) return;
      setSettled({ load, attempt, outcome });
      stop();
      if (outcome.ok) return;
      if (recoverSession(outcome.failure, ownId, onSignedInAgain, leaveForOtherAccount)) return;
      const seconds = retryAfterOf(outcome.failure);
      if (seconds !== null) start(seconds);
    });
    return () => controller.abort();
  }, [load, attempt, ownId, start, stop, onSignedInAgain, leaveForOtherAccount]);

  const current = settled !== null && settled.load === load && settled.attempt === attempt;
  const outcome = settled?.outcome ?? null;
  return {
    data: outcome !== null && outcome.ok ? outcome.value : null,
    failure: current && outcome !== null && !outcome.ok ? outcome.failure : null,
    loading: !current,
    waiting,
    returns,
    reload,
  };
};

export default useStatsRequest;
