import { describe, expect, it } from 'vitest';
import type { ApiFailure, ApiResult } from '../../../shared/api/http';
import type { RunRequest, RunVerdict } from '../model/transport';
import { createApiRunsTransport } from './api-runs-transport';
import {
  createFakeRunClock,
  createFakeRunsApi,
  type FakeRunClock,
  type FakeRunsApi,
} from './fake-runs-api';
import type { ApiRunProgress } from './run-progress';
import {
  RUN_ID,
  runBodyFactory,
  waitingRunBody,
  withData,
  type ServerRunBody,
} from './server-run.factory';

type ResponseFailure = Extract<ApiFailure, { kind: 'response' }>;

const RUNS = 'POST /api/runs';
const POLL = `GET /api/runs/${RUN_ID}`;
const CANCEL = `POST /api/runs/${RUN_ID}/cancel`;
const EXERCISE = {
  id: 'rust-01',
  language: 'rust' as const,
  tests: [
    { id: 't1', expression: 'a()' },
    { id: 't2', expression: 'b()' },
    { id: 't3', expression: 'c()' },
  ],
};
const DRAFT = '  fn a() -> bool { true }\n';
const NETWORK_DOWN: ApiResult = { ok: false, failure: { kind: 'network' } };
const NETWORK_TEXT =
  'No se pudo conectar con el taller. Revisá tu conexión. Podés seguir leyendo y resolviendo las preguntas sin conexión.';
const SESSION_TEXT = 'Tu sesión venció: volvé a ingresar para ejecutar. Tu código sigue guardado.';
const WORKSHOP_TEXT =
  'El taller no pudo ejecutar tu código por una falla propia, no de tu programa. Tu código sigue guardado; volvé a intentar en un momento.';
const ACTIVE_TEXT = 'Ya tenés una ejecución en curso: esperá a que termine.';
const FULL_TEXT = 'El taller está ocupado ahora mismo: reintentá en unos segundos.';

function ok(run: ServerRunBody, status = 200): ApiResult {
  return { ok: true, status, body: withData(run) };
}
const queued = (position: number): ApiResult => ok(waitingRunBody('queued', position), 202);
const running = (): ApiResult => ok(waitingRunBody('running'));
const finished = (overrides: Partial<ServerRunBody> = {}): ApiResult =>
  ok(runBodyFactory.build(overrides));

function apiError(
  status: number,
  code: string,
  message: string,
  extra: Partial<ResponseFailure> = {},
): ApiResult {
  return {
    ok: false,
    failure: {
      kind: 'response',
      status,
      code,
      message,
      fieldErrors: {},
      retryAfterSeconds: null,
      ...extra,
    },
  };
}

interface Harness {
  readonly api: FakeRunsApi;
  readonly clock: FakeRunClock;
  readonly reports: { at: number; progress: ApiRunProgress }[];
  readonly signIns: number[];
  account: number | null;
  readonly controller: AbortController;
  readonly countsLocalAttempts: boolean;
  run(request?: Partial<RunRequest>): Promise<RunVerdict>;
}

function setUp({ account = 41 as number | null, random = 0 } = {}): Harness {
  const clock = createFakeRunClock(random);
  const api = createFakeRunsApi(clock.now);
  const reports: Harness['reports'] = [];
  const signIns: number[] = [];
  const session = { account };
  const controller = new AbortController();
  let ids = 0;
  const transport = createApiRunsTransport({
    client: api.client,
    currentAccount: () => session.account,
    askToSignIn: (accountId) => {
      signIns.push(accountId);
    },
    newRunId: () => {
      ids += 1;
      return `client-run-${ids}`;
    },
    clock,
  });
  return {
    api,
    clock,
    reports,
    signIns,
    get account() {
      return session.account;
    },
    set account(next) {
      session.account = next;
    },
    controller,
    countsLocalAttempts: transport.countsLocalAttempts,
    run: (request = {}) =>
      transport.run(
        { exercise: EXERCISE, draft: DRAFT, customTest: '', signal: controller.signal, ...request },
        (progress) => {
          reports.push({ at: clock.time, progress });
        },
      ),
  };
}

describe('the adapter of /api/runs (A4)', () => {
  it('counts no local attempt: the server counts them (FR-021)', () => {
    expect(setUp().countsLocalAttempts).toBe(false);
  });

  it('sends only clientRunId, exerciseId, the draft as it is and the custom test, as the account and without the signal (FR-001)', async () => {
    const t = setUp();
    t.api.reply(RUNS, finished());

    await t.run({ customTest: 'a() == true' });

    expect(t.api.calls).toEqual([
      {
        route: RUNS,
        body: {
          clientRunId: 'client-run-1',
          exerciseId: 'rust-01',
          code: DRAFT,
          customTest: 'a() == true',
        },
        asUser: 41,
        signal: undefined,
        at: 0,
      },
    ]);
  });

  it('leaves out an empty custom test', async () => {
    const t = setUp();
    t.api.reply(RUNS, finished());

    await t.run();

    expect(t.api.calls[0]?.body).toEqual({
      clientRunId: 'client-run-1',
      exerciseId: 'rust-01',
      code: DRAFT,
    });
  });

  it('sends nothing without a known account and asks to reload (FR-012)', async () => {
    const t = setUp({ account: null });

    expect(await t.run()).toEqual({
      kind: 'transport-failure',
      message:
        'El taller abrió con la copia guardada, sin conexión con el servidor. Recargá la página para ejecutar; tu código sigue guardado.',
    });
    expect(t.api.calls).toEqual([]);
    expect(t.signIns).toEqual([]);
  });

  it('retries and asks to sign in as the account that started the run', async () => {
    const t = setUp();
    t.api.reply(
      RUNS,
      () => {
        t.account = 77;
        return NETWORK_DOWN;
      },
      apiError(401, 'unauthenticated', 'Iniciá sesión para continuar.'),
    );

    await t.run();

    expect(t.api.callsTo(RUNS).map((call) => call.asUser)).toEqual([41, 41]);
    expect(t.signIns).toEqual([41]);
  });

  it('follows the queue and the run, reports each state once and returns the verdict with the attempt', async () => {
    const t = setUp();
    t.api.reply(RUNS, queued(3));
    t.api.reply(POLL, queued(3), queued(1), running(), finished());

    const verdict = await t.run();

    expect(t.reports.map((report) => report.progress)).toEqual([
      { phase: { kind: 'queued', position: 3 }, delayed: false },
      { phase: { kind: 'queued', position: 1 }, delayed: false },
      { phase: { kind: 'running' }, delayed: false },
    ]);
    expect(verdict).toMatchObject({ kind: 'executed', success: true, attemptId: 1873 });
  });

  it('does not report the queue of the acceptance: the first report comes from the first poll (FR-039)', async () => {
    const t = setUp();
    t.api.reply(RUNS, queued(1));
    t.api.reply(POLL, running(), finished());

    await t.run();

    expect(t.reports).toEqual([
      { at: 300, progress: { phase: { kind: 'running' }, delayed: false } },
    ]);
  });

  it('waits from 0.3 s to 2 s between polls, with one request at a time (SC-007)', async () => {
    const t = setUp();
    t.api.reply(RUNS, queued(1));
    t.api.reply(POLL, ...Array.from({ length: 9 }, () => queued(1)), finished());

    await t.run();

    expect(t.clock.waits).toEqual([300, 450, 675, 1013, 1519, 2000, 2000, 2000, 2000, 2000]);
    expect(t.api.inFlightPeak()).toBe(1);
  });

  it('adds the delay notice at 15 s, once, to the state that shows, without breaking the schedule (Q3)', async () => {
    const t = setUp();
    t.api.reply(RUNS, queued(2));
    t.api.reply(POLL, () => (t.api.callsTo(POLL).length > 12 ? finished() : queued(2)));

    await t.run();

    expect(t.reports.filter((report) => report.progress.delayed)).toEqual([
      { at: 15_000, progress: { phase: { kind: 'queued', position: 2 }, delayed: true } },
    ]);
    const times = t.api.callsTo(POLL).map((call) => call.at);
    const gaps = times.slice(1).map((at, index) => at - times[index]);
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(300);
    expect(Math.max(...gaps)).toBeLessThanOrEqual(2000);
  });

  const settle = () => new Promise((resolve) => setTimeout(resolve));
  const hang = () => new Promise<ApiResult>(() => undefined);

  it.for([
    ['the submission', { kind: 'running' }],
    ['a poll', { kind: 'queued', position: 1 }],
  ] as const)(
    'shows the delay notice at 15 s while %s hangs, with what is known (FR-006, FR-036)',
    async ([hung, phase]) => {
      const t = setUp();
      t.api.reply(RUNS, hung === 'the submission' ? hang : queued(1));
      t.api.reply(POLL, hang);
      void t.run();
      await settle();

      t.clock.advance(15_000 - t.clock.time - 1);
      expect(t.reports).toEqual([]);
      t.clock.advance(1);

      expect(t.reports).toEqual([{ at: 15_000, progress: { phase, delayed: true } }]);
    },
  );

  it('keeps the delay notice when the run changes of phase', async () => {
    const t = setUp();
    t.api.reply(RUNS, queued(2));
    t.api.reply(POLL, () => {
      const polls = t.api.callsTo(POLL).length;
      if (polls > 14) return finished();
      return polls > 12 ? running() : queued(2);
    });

    await t.run();

    expect(t.reports.at(-1)?.progress).toEqual({ phase: { kind: 'running' }, delayed: true });
  });

  it('after waiting its turn, shows the place of the acceptance at once (FR-036)', async () => {
    const t = setUp();
    t.api.reply(
      RUNS,
      apiError(429, 'quota_exceeded', ACTIVE_TEXT, { quota: 'active', retryAfterSeconds: 3 }),
      queued(5),
    );
    t.api.reply(POLL, hang);
    void t.run();
    await settle();

    expect(t.reports.map((report) => report.progress.phase)).toEqual([
      { kind: 'waiting-turn', retryInSeconds: 3 },
      { kind: 'queued', position: 5 },
    ]);
  });

  it('shows the place of the acceptance when the first poll fails (FR-036)', async () => {
    const t = setUp();
    t.api.reply(RUNS, queued(4));
    t.api.reply(POLL, NETWORK_DOWN, NETWORK_DOWN, finished());

    await t.run();

    expect(t.reports).toEqual([
      { at: 300, progress: { phase: { kind: 'queued', position: 4 }, delayed: false } },
    ]);
  });

  it('shows no delay notice after the run ended', async () => {
    const t = setUp();
    t.api.reply(RUNS, finished());

    await t.run();
    t.clock.advance(60_000);

    expect(t.reports).toEqual([]);
  });

  it('shows no delay notice after an abort, even while the submission still hangs', async () => {
    const t = setUp();
    t.api.reply(RUNS, hang);
    void t.run();
    await settle();

    t.controller.abort();
    t.clock.advance(60_000);

    expect(t.reports).toEqual([]);
  });

  it('sends a lost submission again with the same clientRunId and gets the same run (FR-003, SC-008)', async () => {
    const t = setUp();
    t.api.reply(RUNS, NETWORK_DOWN, finished());

    await t.run();

    const bodies = t.api.callsTo(RUNS).map((call) => call.body);
    expect(bodies).toHaveLength(2);
    expect(bodies[1]).toEqual(bodies[0]);
    expect(t.clock.waits).toEqual([500]);
  });

  it('ends in the connection failure after three lost submissions', async () => {
    const t = setUp();
    t.api.reply(RUNS, NETWORK_DOWN);

    expect(await t.run()).toEqual({ kind: 'transport-failure', message: NETWORK_TEXT });
    expect(t.api.callsTo(RUNS)).toHaveLength(3);
    expect(t.clock.waits).toEqual([500, 1000]);
  });

  it('ends in «not available» after three 5xx without the error of the API', async () => {
    const t = setUp();
    t.api.reply(RUNS, { ok: false, failure: { kind: 'unexpected', status: 502 } });

    expect(await t.run()).toEqual({
      kind: 'transport-failure',
      message:
        'El taller no está disponible ahora. Tu código sigue guardado; volvé a intentar más tarde.',
    });
    expect(t.api.callsTo(RUNS)).toHaveLength(3);
  });

  it('waits its turn on the active quota, at least the Retry-After and growing, says when, and sends the same request (Q3, US4-5)', async () => {
    const t = setUp();
    const active = apiError(429, 'quota_exceeded', ACTIVE_TEXT, {
      quota: 'active',
      retryAfterSeconds: 3,
    });
    t.api.reply(RUNS, active, active, finished());

    await t.run();

    expect(t.clock.waits).toEqual([3000, 4500]);
    expect(t.reports.map((report) => report.progress.phase)).toEqual([
      { kind: 'waiting-turn', retryInSeconds: 3 },
      { kind: 'waiting-turn', retryInSeconds: 5 },
    ]);
    const bodies = t.api.callsTo(RUNS).map((call) => JSON.stringify(call.body));
    expect(new Set(bodies).size).toBe(1);
  });

  it('gives up a full queue after two minutes with the message of the server (FR-010)', async () => {
    const t = setUp();
    t.api.reply(RUNS, apiError(503, 'queue_full', FULL_TEXT, { retryAfterSeconds: 10 }));

    expect(await t.run()).toEqual({ kind: 'transport-failure', message: FULL_TEXT });
    expect(t.api.callsTo(RUNS).map((call) => call.at)).toEqual([0, 10_000, 25_000, 47_500, 81_250]);
  });

  it('waiting its turn for two minutes stays under 30 submissions in any minute and gives up at two minutes (FR-010)', async () => {
    const t = setUp({ random: 0.999 });
    t.api.reply(
      RUNS,
      apiError(429, 'quota_exceeded', ACTIVE_TEXT, { quota: 'active', retryAfterSeconds: 3 }),
    );

    const verdict = await t.run();

    const times = t.api.callsTo(RUNS).map((call) => call.at);
    const busiestMinute = Math.max(
      ...times.map((start) => times.filter((at) => at >= start && at < start + 60_000).length),
    );
    expect(busiestMinute).toBeLessThan(30);
    expect(Math.max(...times)).toBeLessThan(120_000);
    expect(verdict).toEqual({ kind: 'transport-failure', message: ACTIVE_TEXT });
  });

  it('shows a quota with a window and when to run again, without sending it again (FR-011)', async () => {
    const t = setUp();
    const message = 'Hiciste demasiadas ejecuciones en el último minuto: esperá un momento.';
    t.api.reply(
      RUNS,
      apiError(429, 'quota_exceeded', message, { quota: 'per_minute', retryAfterSeconds: 40 }),
    );

    expect(await t.run()).toEqual({
      kind: 'transport-failure',
      message: `${message} Podés volver a ejecutar en 40 s.`,
    });
    expect(t.api.callsTo(RUNS)).toHaveLength(1);
  });

  it('asks to sign in again with the account when the submission gets 401 (FR-012)', async () => {
    const t = setUp();
    t.api.reply(RUNS, apiError(401, 'unauthenticated', 'Iniciá sesión para continuar.'));

    expect(await t.run()).toEqual({ kind: 'transport-failure', message: SESSION_TEXT });
    expect(t.signIns).toEqual([41]);
  });

  it('stops polling and asks to sign in when a poll gets 401 (FR-013)', async () => {
    const t = setUp();
    t.api.reply(RUNS, queued(1));
    t.api.reply(POLL, apiError(401, 'unauthenticated', 'Iniciá sesión para continuar.'));

    expect(await t.run()).toEqual({ kind: 'transport-failure', message: SESSION_TEXT });
    expect(t.api.callsTo(POLL)).toHaveLength(1);
    expect(t.signIns).toEqual([41]);
  });

  it('shows a 404 of a poll as not run, with the message of the API (FR-013)', async () => {
    const t = setUp();
    t.api.reply(RUNS, queued(1));
    t.api.reply(POLL, apiError(404, 'not_found', 'No existe lo que pedís.'));

    expect(await t.run()).toEqual({
      kind: 'transport-failure',
      message: 'No existe lo que pedís.',
    });
  });

  it('keeps polling through 30 s of failures, then shows the connection failure without cancelling (FR-005)', async () => {
    const t = setUp();
    t.api.reply(RUNS, queued(1));
    t.api.reply(POLL, NETWORK_DOWN);

    expect(await t.run()).toEqual({ kind: 'transport-failure', message: NETWORK_TEXT });
    const times = t.api.callsTo(POLL).map((call) => call.at);
    expect(times[times.length - 1] - times[0]).toBeGreaterThanOrEqual(30_000);
    expect(t.api.callsTo(CANCEL)).toHaveLength(0);
  });

  it('waits the Retry-After of a 429 before the next poll (FR-005)', async () => {
    const t = setUp();
    t.api.reply(RUNS, queued(1));
    t.api.reply(
      POLL,
      apiError(429, 'too_many_requests', 'Demasiados intentos.', { retryAfterSeconds: 5 }),
      finished(),
    );

    await t.run();

    expect(t.clock.waits).toEqual([300, 5000]);
  });

  it('never waits less than the schedule nor more than 10 s for the Retry-After of a poll', async () => {
    const t = setUp();
    const limited = (retryAfterSeconds: number) =>
      apiError(429, 'too_many_requests', 'Demasiados intentos.', { retryAfterSeconds });
    t.api.reply(RUNS, queued(1));
    t.api.reply(POLL, limited(0), limited(3600), finished());

    await t.run();

    expect(t.clock.waits).toEqual([300, 450, 10_000]);
  });

  it('adds chance to the wait of its turn', async () => {
    const t = setUp({ random: 0.5 });
    t.api.reply(
      RUNS,
      apiError(429, 'quota_exceeded', ACTIVE_TEXT, { quota: 'active' }),
      finished(),
    );

    await t.run();

    expect(t.clock.waits).toEqual([3500]);
  });

  it('an abort while it waits its turn sends nothing else (FR-008)', async () => {
    const t = setUp();
    t.api.reply(RUNS, apiError(429, 'quota_exceeded', ACTIVE_TEXT, { quota: 'active' }));
    t.clock.after(1000, () => t.controller.abort());

    await expect(t.run()).rejects.toMatchObject({ name: 'AbortError' });
    expect(t.api.calls.map((call) => call.route)).toEqual([RUNS]);
  });

  it('polls with the signal of the run', async () => {
    const t = setUp();
    t.api.reply(RUNS, queued(1));
    t.api.reply(POLL, finished());

    await t.run();

    expect(t.api.callsTo(POLL)[0]?.signal).toBe(t.controller.signal);
  });

  it('counts the 30 s of failures again after a good poll (FR-005)', async () => {
    const t = setUp();
    let recovered = false;
    t.api.reply(RUNS, queued(1));
    t.api.reply(POLL, () => {
      if (t.clock.time < 25_000) return NETWORK_DOWN;
      if (!recovered) {
        recovered = true;
        return running();
      }
      return t.clock.time < 50_000 ? NETWORK_DOWN : finished();
    });

    expect(await t.run()).toMatchObject({ kind: 'executed' });
  });

  it('keeps the schedule growing after a failed poll', async () => {
    const t = setUp();
    t.api.reply(RUNS, queued(1));
    t.api.reply(POLL, running(), running(), NETWORK_DOWN, running(), finished());

    await t.run();

    expect(t.clock.waits).toEqual([300, 450, 675, 1013, 1519]);
  });

  it.for([
    { lasting: 29_999, kind: 'executed' },
    { lasting: 30_000, kind: 'transport-failure' },
  ])('after $lasting ms of failures the run ends as $kind (FR-005)', async ({ lasting, kind }) => {
    const t = setUp();
    let firstFailureAt: number | null = null;
    t.api.reply(RUNS, queued(1));
    t.api.reply(
      POLL,
      () => {
        firstFailureAt = t.clock.time;
        return NETWORK_DOWN;
      },
      () => {
        t.clock.time = (firstFailureAt ?? 0) + lasting;
        return NETWORK_DOWN;
      },
      finished(),
    );

    expect((await t.run()).kind).toBe(kind);
  });

  it.for([
    { at: 12 * 60_000 - 1, kind: 'executed', cancellations: 0 },
    { at: 12 * 60_000, kind: 'transport-failure', cancellations: 1 },
  ])('a run still going at $at ms ends as $kind (FR-006)', async ({ at, kind, cancellations }) => {
    const t = setUp();
    t.api.reply(RUNS, queued(1));
    t.api.reply(
      POLL,
      () => {
        t.clock.time = at;
        return running();
      },
      finished(),
    );
    t.api.reply(CANCEL, running());

    expect((await t.run()).kind).toBe(kind);
    expect(t.api.callsTo(CANCEL)).toHaveLength(cancellations);
  });

  it.for([
    { over: 0, submissions: 3, kind: 'executed' },
    { over: 1, submissions: 2, kind: 'transport-failure' },
  ])(
    'a turn that ends $over ms after the 2 minutes gives $submissions submissions (FR-010)',
    async ({ over, submissions, kind }) => {
      const t = setUp();
      const busy = apiError(429, 'quota_exceeded', ACTIVE_TEXT, { quota: 'active' });
      t.api.reply(
        RUNS,
        busy,
        () => {
          t.clock.time = 120_000 - 4500 + over;
          return busy;
        },
        finished(),
      );

      expect((await t.run()).kind).toBe(kind);
      expect(t.api.callsTo(RUNS)).toHaveLength(submissions);
    },
  );

  it('an abort while the submission is in flight cancels the accepted run and throws AbortError (Review Focus 1)', async () => {
    const t = setUp();
    let accept: (result: ApiResult) => void = () => undefined;
    t.api.reply(
      RUNS,
      () =>
        new Promise<ApiResult>((resolve) => {
          accept = resolve;
        }),
    );
    t.api.reply(CANCEL, ok(waitingRunBody('queued', 1)));

    const pending = t.run();
    t.controller.abort();
    accept(queued(1));

    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    expect(t.api.callsTo(CANCEL)).toHaveLength(1);
    expect(t.api.callsTo(CANCEL)[0].signal).toBeUndefined();
    expect(t.api.callsTo(POLL)).toHaveLength(0);
  });

  it('an abort while the run waits in the queue cancels it and throws AbortError (FR-007, FR-008)', async () => {
    const t = setUp();
    t.api.reply(RUNS, queued(2));
    t.api.reply(POLL, () => {
      t.controller.abort();
      return queued(2);
    });
    t.api.reply(CANCEL, ok(waitingRunBody('queued', 2)));

    await expect(t.run()).rejects.toMatchObject({ name: 'AbortError' });
    expect(t.api.callsTo(POLL)).toHaveLength(1);
    expect(t.api.callsTo(CANCEL)).toHaveLength(1);
  });

  it('cancels as the account that submitted the run', async () => {
    const t = setUp();
    t.api.reply(RUNS, queued(1));
    t.api.reply(POLL, () => {
      t.account = 77;
      t.controller.abort();
      return queued(1);
    });
    t.api.reply(CANCEL, ok(waitingRunBody('queued', 1)));

    await expect(t.run()).rejects.toMatchObject({ name: 'AbortError' });
    expect(t.api.callsTo(CANCEL)[0]?.asUser).toBe(41);
  });

  it('an abort while a rejected submission is in flight sends nothing else and throws AbortError', async () => {
    const t = setUp();
    t.api.reply(RUNS, () => {
      t.controller.abort();
      return apiError(429, 'quota_exceeded', ACTIVE_TEXT, { quota: 'active' });
    });

    await expect(t.run()).rejects.toMatchObject({ name: 'AbortError' });
    expect(t.api.calls.map((call) => call.route)).toEqual([RUNS]);
  });

  it('an abort while the submission is in flight does not ask to sign in for its late 401', async () => {
    const t = setUp();
    t.api.reply(RUNS, () => {
      t.controller.abort();
      return apiError(401, 'unauthenticated', 'Iniciá sesión para continuar.');
    });

    await expect(t.run()).rejects.toMatchObject({ name: 'AbortError' });
    expect(t.signIns).toEqual([]);
  });

  it('sends nothing with a signal aborted before it starts', async () => {
    const t = setUp();
    t.controller.abort();

    await expect(t.run()).rejects.toMatchObject({ name: 'AbortError' });
    expect(t.api.calls).toEqual([]);
  });

  it('cancels and shows the failure of the workshop after 12 minutes without an end (FR-006)', async () => {
    const t = setUp();
    t.api.reply(RUNS, ok(waitingRunBody('running'), 202));
    t.api.reply(POLL, running());
    t.api.reply(CANCEL, running());

    expect(await t.run()).toEqual({ kind: 'transport-failure', message: WORKSHOP_TEXT });
    expect(t.api.callsTo(CANCEL)).toHaveLength(1);
    expect(t.clock.time).toBeGreaterThanOrEqual(12 * 60_000);
  });
});
