import { describe, expect, it } from 'vitest';
import { createApiClient } from '../../../shared/api/http';
import { createFakeFetch, type FakeReply } from '../../../shared/api/http/fake-fetch';
import {
  curriculumFactory,
  overviewFactory,
  queueFactory,
  runsBody,
  statsBody,
} from '../model/usage.factory';
import { getCurriculumStats, getOverview, getQueue, listRuns } from './usage-endpoints';

const SIGNAL = new AbortController().signal;
const TIMEOUT_MESSAGE = 'Las estadísticas tardaron demasiado. Probá de nuevo en un rato.';

function clientWith(reply: FakeReply) {
  const fake = createFakeFetch([reply]);
  const client = createApiClient({ fetch: fake.fetch, readCookies: () => 'XSRF-TOKEN=abc' });
  return { client, calls: fake.calls };
}

function requestOf(path: string | undefined) {
  const url = new URL(path ?? '', 'http://taller');
  return { pathname: url.pathname, query: Object.fromEntries(url.searchParams) };
}

describe('the requests of «Uso del taller»', () => {
  it('asks for the overview without a period the first time, as a plain GET', async () => {
    const { client, calls } = clientWith({ status: 200, json: statsBody(overviewFactory.build()) });
    const outcome = await getOverview(client, null, SIGNAL);
    expect(outcome.ok).toBe(true);
    expect(calls[0]?.path).toBe('/api/admin/stats/overview');
    expect(calls[0]?.method).toBe('GET');
    expect(calls[0]?.headers['x-taller-user']).toBeUndefined();
  });

  it('sends the chosen period', async () => {
    const { client, calls } = clientWith({ status: 200, json: statsBody(overviewFactory.build()) });
    await getOverview(
      client,
      { from: '2026-09-01', to: '2026-09-30', granularity: 'week' },
      SIGNAL,
    );
    expect(requestOf(calls[0]?.path)).toEqual({
      pathname: '/api/admin/stats/overview',
      query: { from: '2026-09-01', to: '2026-09-30', granularity: 'week' },
    });
  });

  it('sends only the filters that were chosen', async () => {
    const { client, calls } = clientWith({
      status: 200,
      json: statsBody(curriculumFactory.build()),
    });
    await getCurriculumStats(client, null, { catalog: 'lab', language: 'rust', level: '' }, SIGNAL);
    expect(requestOf(calls[0]?.path)).toEqual({
      pathname: '/api/admin/stats/exercises',
      query: { catalog: 'lab', language: 'rust' },
    });
  });

  it('asks for the queue', async () => {
    const { client, calls } = clientWith({ status: 200, json: queueFactory.build() });
    const outcome = await getQueue(client, SIGNAL);
    expect(outcome.ok).toBe(true);
    expect(calls[0]?.path).toBe('/api/admin/queue');
  });

  it('pages the runs with the cursor and trims the exercise', async () => {
    const { client, calls } = clientWith({ status: 200, json: runsBody([]) });
    await listRuns(
      client,
      { status: 'infra_error', exercise: ' rust-01 ', since: '' },
      '019a0000-0000-7000-8000-000000000002',
      SIGNAL,
    );
    expect(requestOf(calls[0]?.path)).toEqual({
      pathname: '/api/admin/runs',
      query: {
        status: 'infra_error',
        exercise: 'rust-01',
        cursor: '019a0000-0000-7000-8000-000000000002',
      },
    });
  });

  it('turns a body outside the contract into an unexpected failure', async () => {
    const { client } = clientWith({ status: 200, json: { data: [] } });
    expect(await getQueue(client, SIGNAL)).toEqual({
      ok: false,
      failure: { kind: 'unexpected', status: 200 },
    });
  });

  it('passes a stats timeout through with its wait', async () => {
    const { client } = clientWith({
      status: 503,
      json: { message: TIMEOUT_MESSAGE, code: 'stats_timeout' },
      headers: { 'Retry-After': '30' },
    });
    expect(await getOverview(client, null, SIGNAL)).toEqual({
      ok: false,
      failure: {
        kind: 'response',
        status: 503,
        code: 'stats_timeout',
        message: TIMEOUT_MESSAGE,
        fieldErrors: {},
        retryAfterSeconds: 30,
      },
    });
  });
});
