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

export interface StatsRequestOptions {
  // False when each answer leaves a record of who looked: then only the admin repeats it.
  readonly repeatsAfterSignIn?: boolean;
}

interface Settled<T> {
  readonly load: StatsLoader<T>;
  readonly attempt: number;
  readonly outcome: AdminOutcome<T>;
}

function failureOf(outcome: AdminOutcome<unknown>): ApiFailure | null {
  return outcome.ok ? null : outcome.failure;
}

function retryAfterOf(failure: ApiFailure): number | null {
  return failure.kind === 'response' ? failure.retryAfterSeconds : null;
}

const useStatsRequest = <T>(
  load: StatsLoader<T>,
  ownId: number,
  { repeatsAfterSignIn = true }: StatsRequestOptions = {},
): StatsRequest<T> => {
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<Settled<T> | null>(null);
  const [returns, setReturns] = useState(0);
  const { waiting, start, stop } = useRetryCountdown();
  const leaveForOtherAccount = useOtherAccountExit();
  const reload = useCallback(() => setAttempt((count) => count + 1), []);
  const onSignedInAgain = useCallback(() => {
    if (repeatsAfterSignIn) reload();
    setReturns((count) => count + 1);
  }, [reload, repeatsAfterSignIn]);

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

  const answered = settled !== null && settled.load === load && settled.attempt === attempt;
  return {
    data: settled?.outcome.ok ? settled.outcome.value : null,
    failure: answered ? failureOf(settled.outcome) : null,
    loading: !answered,
    waiting,
    returns,
    reload,
  };
};

export default useStatsRequest;
