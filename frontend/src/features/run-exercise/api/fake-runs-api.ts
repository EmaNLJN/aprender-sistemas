import type { ApiClient, ApiRequestOptions, ApiResult } from '../../../shared/api/http';
import type { RunClock } from './api-runs-transport';

export type FakeReply = ApiResult | (() => ApiResult | Promise<ApiResult>);

export interface RecordedRunsCall {
  readonly route: string;
  readonly body: unknown;
  readonly asUser: number | undefined;
  readonly signal: AbortSignal | undefined;
  readonly at: number;
}

export interface FakeRunsApi {
  readonly client: Pick<ApiClient, 'get' | 'send'>;
  readonly calls: RecordedRunsCall[];
  reply(route: string, ...replies: FakeReply[]): void;
  callsTo(route: string): RecordedRunsCall[];
  inFlightPeak(): number;
}

export interface FakeRunClock extends RunClock {
  readonly waits: number[];
  time: number;
  advance(ms: number): void;
}

export function createFakeRunsApi(now: () => number): FakeRunsApi {
  const calls: RecordedRunsCall[] = [];
  const queues = new Map<string, FakeReply[]>();
  let inFlight = 0;
  let peak = 0;

  async function answer(
    route: string,
    body: unknown,
    options: ApiRequestOptions = {},
  ): Promise<ApiResult> {
    calls.push({ route, body, asUser: options.asUser, signal: options.signal, at: now() });
    const queue = queues.get(route) ?? [];
    const [reply] = queue;
    if (reply === undefined) throw new Error(`the fake runs API has no reply for ${route}`);
    if (queue.length > 1) queue.shift();
    inFlight += 1;
    peak = Math.max(peak, inFlight);
    try {
      return typeof reply === 'function' ? await reply() : reply;
    } finally {
      inFlight -= 1;
    }
  }

  return {
    client: {
      get: (path, options) => answer(`GET ${path}`, undefined, options),
      send: (method, path, body, options) => answer(`${method} ${path}`, body, options),
    },
    calls,
    reply(route, ...replies) {
      queues.set(route, replies);
    },
    callsTo: (route) => calls.filter((call) => call.route === route),
    inFlightPeak: () => peak,
  };
}

// `wait` and `advance` move the time; a timer of `after` only fires when one of them reaches it.
export function createFakeRunClock(random = 0): FakeRunClock {
  const timers = new Set<{ readonly at: number; readonly run: () => void }>();
  const nextDue = (end: number) =>
    [...timers].filter((timer) => timer.at <= end).sort((left, right) => left.at - right.at)[0];
  const clock: FakeRunClock = {
    time: 0,
    waits: [],
    now: () => clock.time,
    async wait(ms) {
      clock.waits.push(ms);
      clock.advance(ms);
    },
    after(ms, run) {
      const timer = { at: clock.time + ms, run };
      timers.add(timer);
      return () => void timers.delete(timer);
    },
    advance(ms) {
      const end = clock.time + ms;
      for (let timer = nextDue(end); timer !== undefined; timer = nextDue(end)) {
        timers.delete(timer);
        clock.time = timer.at;
        timer.run();
      }
      clock.time = end;
    },
    random: () => random,
  };
  return clock;
}
