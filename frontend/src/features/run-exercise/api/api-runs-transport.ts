import type { ApiClient } from '../../../shared/api/http';
import type { ExerciseTransport } from '../model/transport';
import type { ApiRunProgress } from './run-progress';

export interface RunClock {
  now(): number;
  wait(ms: number, signal: AbortSignal): Promise<void>;
  random(): number;
}

export interface ApiRunsTransportOptions {
  readonly client: Pick<ApiClient, 'get' | 'send'>;
  readonly currentAccount: () => number | null;
  readonly askToSignIn: (accountId: number | null) => void;
  readonly newRunId: () => string;
  readonly clock: RunClock;
}

export const createApiRunsTransport: (
  options: ApiRunsTransportOptions,
) => ExerciseTransport<ApiRunProgress> = () => {
  throw new Error('not implemented');
};
