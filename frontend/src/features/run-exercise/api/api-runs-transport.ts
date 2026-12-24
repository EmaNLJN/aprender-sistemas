import { WORKSHOP_FAILURE } from '../../../entities/exercise';
import type { ApiClient, ApiRequestOptions } from '../../../shared/api/http';
import type { ExerciseTransport, ReportProgress, RunRequest, RunVerdict } from '../model/transport';
import {
  decidePoll,
  decideSubmit,
  NETWORK,
  OFFLINE_START,
  type PollDecision,
  type SubmitDecision,
} from './run-decisions';
import type { ApiRunPhase, ApiRunProgress } from './run-progress';
import {
  DELAY_NOTICE_MS,
  POLL_FAILURE_LIMIT_MS,
  SAFETY_NET_MS,
  SUBMIT_RETRY_DELAYS_MS,
  TURN_LIMIT_MS,
  pollDelayMs,
  pollRetryDelayMs,
  turnDelayMs,
} from './run-schedule';
import { verdictOfRun } from './run-verdict';
import { FINAL_STATUSES, type ServerRun } from './server-run';

export interface RunClock {
  now(): number;
  wait(ms: number, signal: AbortSignal): Promise<void>;
  after(ms: number, run: () => void): () => void;
  random(): number;
}

export interface ApiRunsTransportOptions {
  readonly client: Pick<ApiClient, 'get' | 'send'>;
  readonly currentAccount: () => number | null;
  readonly askToSignIn: (accountId: number) => void;
  readonly newRunId: () => string;
  readonly clock: RunClock;
}

const RUNS_PATH = '/api/runs';

interface SubmitBody {
  readonly clientRunId: string;
  readonly exerciseId: string;
  readonly code: string;
  readonly customTest?: string;
}

type Submitted = { readonly run: ServerRun } | { readonly verdict: RunVerdict };

interface SubmitState {
  retries: number;
  turns: number;
  firstTurnAt: number | null;
}

interface PollState {
  polls: number;
  failingSince: number | null;
  nextDelay: number;
}

function abortError(): DOMException {
  return new DOMException('La ejecución se canceló.', 'AbortError');
}

function phaseOf(run: ServerRun): ApiRunPhase {
  return run.status === 'queued'
    ? { kind: 'queued', position: run.queuePosition ?? 1 }
    : { kind: 'running' };
}

function samePhase(left: ApiRunPhase, right: ApiRunPhase): boolean {
  if (left.kind === 'queued' && right.kind === 'queued') return left.position === right.position;
  if (left.kind === 'waiting-turn' && right.kind === 'waiting-turn')
    return left.retryInSeconds === right.retryInSeconds;
  return left.kind === right.kind;
}

class ServerRunSession {
  private phase: ApiRunPhase = { kind: 'running' };
  private delayed = false;
  private reported = false;
  private readonly startedAt: number;

  constructor(
    private readonly options: ApiRunsTransportOptions,
    private readonly request: RunRequest,
    private readonly report: ReportProgress<ApiRunProgress>,
    private readonly accountId: number,
  ) {
    this.startedAt = options.clock.now();
  }

  async execute(): Promise<RunVerdict> {
    this.throwIfAborted();
    const stopNotice = this.scheduleDelayNotice();
    try {
      return await this.submitAndFollow();
    } finally {
      stopNotice();
    }
  }

  private async submitAndFollow(): Promise<RunVerdict> {
    const submitted = await this.submit(this.body());
    if ('verdict' in submitted) return submitted.verdict;
    try {
      return await this.follow(submitted.run);
    } catch (error) {
      if (this.request.signal.aborted) this.cancelQuietly(submitted.run.id);
      throw error;
    }
  }

  // A timer of its own, so that the notice also shows while a request hangs (FR-006).
  private scheduleDelayNotice(): () => void {
    const cancel = this.options.clock.after(DELAY_NOTICE_MS, () => {
      this.delayed = true;
      this.publish();
    });
    const { signal } = this.request;
    signal.addEventListener('abort', cancel, { once: true });
    return () => {
      cancel();
      signal.removeEventListener('abort', cancel);
    };
  }

  private body(): SubmitBody {
    const { exercise, draft, customTest } = this.request;
    const body = { clientRunId: this.options.newRunId(), exerciseId: exercise.id, code: draft };
    return customTest === '' ? body : { ...body, customTest };
  }

  private async submit(body: SubmitBody): Promise<Submitted> {
    const state: SubmitState = { retries: 0, turns: 0, firstTurnAt: null };
    for (;;) {
      const decision = await this.send(body);
      if (decision.kind === 'accepted') return { run: decision.run };
      if (decision.kind === 'stop')
        return { verdict: this.stop(decision.message, decision.signIn) };
      const delay =
        decision.kind === 'retry'
          ? this.retryDelay(state)
          : this.turnDelay(state, decision.retryAfterSeconds);
      if (delay === null) return { verdict: this.failure(decision.message) };
      await this.pause(delay);
    }
  }

  private async send(body: SubmitBody): Promise<SubmitDecision> {
    const result = await this.options.client.send('POST', RUNS_PATH, body, this.asUser());
    const decision = decideSubmit(result, new Date(this.options.clock.now()));
    if (!this.request.signal.aborted) return decision;
    if (decision.kind === 'accepted') this.cancelQuietly(decision.run.id);
    throw abortError();
  }

  private retryDelay(state: SubmitState): number | null {
    const delay = SUBMIT_RETRY_DELAYS_MS[state.retries];
    if (delay === undefined) return null;
    state.retries += 1;
    return delay;
  }

  private turnDelay(state: SubmitState, retryAfterSeconds: number): number | null {
    const now = this.options.clock.now();
    state.firstTurnAt ??= now;
    const delay = turnDelayMs(retryAfterSeconds, state.turns, () => this.options.clock.random());
    if (now + delay - state.firstTurnAt > TURN_LIMIT_MS) return null;
    state.turns += 1;
    this.show({ kind: 'waiting-turn', retryInSeconds: Math.ceil(delay / 1000) });
    return delay;
  }

  private async follow(accepted: ServerRun): Promise<RunVerdict> {
    let run = accepted;
    if (!FINAL_STATUSES.has(run.status)) this.accept(phaseOf(run));
    const state: PollState = { polls: 0, failingSince: null, nextDelay: pollDelayMs(0) };
    for (;;) {
      if (FINAL_STATUSES.has(run.status)) return verdictOfRun(run, this.request.exercise);
      if (this.options.clock.now() - this.startedAt >= SAFETY_NET_MS) {
        this.cancelQuietly(run.id);
        return this.failure(WORKSHOP_FAILURE);
      }
      await this.pause(state.nextDelay);
      const decision = await this.poll(run.id, state);
      if (decision.kind === 'stop') return this.stop(decision.message, decision.signIn);
      if (decision.kind === 'run') {
        run = decision.run;
        if (!FINAL_STATUSES.has(run.status)) this.show(phaseOf(run));
        state.failingSince = null;
        state.nextDelay = pollDelayMs(state.polls);
      } else {
        if (this.failingTooLong(state)) return this.failure(NETWORK);
        this.show(this.phase);
        state.nextDelay = pollRetryDelayMs(state.polls, decision.retryAfterSeconds);
      }
    }
  }

  private async poll(runId: string, state: PollState): Promise<PollDecision> {
    const result = await this.options.client.get(`${RUNS_PATH}/${runId}`, {
      signal: this.request.signal,
    });
    this.throwIfAborted();
    state.polls += 1;
    return decidePoll(result);
  }

  private failingTooLong(state: PollState): boolean {
    const now = this.options.clock.now();
    state.failingSince ??= now;
    return now - state.failingSince >= POLL_FAILURE_LIMIT_MS;
  }

  private async pause(ms: number): Promise<void> {
    await this.options.clock.wait(ms, this.request.signal);
    this.throwIfAborted();
  }

  // With a free slot the first poll already says «running»: the queue is not worth a flash (FR-039).
  private accept(phase: ApiRunPhase): void {
    if (this.reported) this.show(phase);
    else this.phase = phase;
  }

  private show(next: ApiRunPhase): void {
    if (this.reported && samePhase(this.phase, next)) return;
    this.phase = next;
    this.publish();
  }

  private publish(): void {
    this.reported = true;
    this.report({ phase: this.phase, delayed: this.delayed });
  }

  private stop(message: string, signIn: boolean): RunVerdict {
    if (signIn) this.options.askToSignIn(this.accountId);
    return this.failure(message);
  }

  private failure(message: string): RunVerdict {
    return { kind: 'transport-failure', message };
  }

  private cancelQuietly(runId: string): void {
    void this.options.client
      .send('POST', `${RUNS_PATH}/${runId}/cancel`, undefined, this.asUser())
      .catch(() => undefined);
  }

  private asUser(): ApiRequestOptions {
    return { asUser: this.accountId };
  }

  private throwIfAborted(): void {
    if (this.request.signal.aborted) throw abortError();
  }
}

export function createApiRunsTransport(
  options: ApiRunsTransportOptions,
): ExerciseTransport<ApiRunProgress> {
  return {
    countsLocalAttempts: false,
    unavailableReason: () => (options.currentAccount() === null ? OFFLINE_START : null),
    async run(request, report) {
      const accountId = options.currentAccount();
      if (accountId === null) return { kind: 'transport-failure', message: OFFLINE_START };
      return new ServerRunSession(options, request, report, accountId).execute();
    },
  };
}
