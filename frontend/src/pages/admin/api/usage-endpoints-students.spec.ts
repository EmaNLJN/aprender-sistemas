import { describe, expect, it } from 'vitest';
import { createApiClient } from '../../../shared/api/http';
import { createFakeFetch, type FakeReply } from '../../../shared/api/http/fake-fetch';
import { pageBody } from '../model/admin.factory';
import {
  runsBody,
  statsBody,
  studentDetailFactory,
  studentRowFactory,
} from '../model/usage.factory';
import { getStudentDetail, listAccountRuns, listStudents } from './usage-endpoints';

const SIGNAL = new AbortController().signal;

function clientWith(reply: FakeReply) {
  const fake = createFakeFetch([reply]);
  const client = createApiClient({ fetch: fake.fetch, readCookies: () => 'XSRF-TOKEN=abc' });
  return { client, calls: fake.calls };
}

function requestOf(path: string | undefined) {
  const url = new URL(path ?? '', 'http://taller');
  return { pathname: url.pathname, query: Object.fromEntries(url.searchParams) };
}

describe('the requests of an account', () => {
  it('lists the students 25 at a time, without the default order', async () => {
    const { client, calls } = clientWith({
      status: 200,
      json: pageBody([studentRowFactory.build({ id: 3, name: 'Ana Pérez' })], 1, 1, 1),
    });
    const outcome = await listStudents(
      client,
      { page: 1, q: '', inactiveSince: '', sort: 'name' },
      SIGNAL,
    );
    expect(requestOf(calls[0]?.path)).toEqual({
      pathname: '/api/admin/stats/students',
      query: { page: '1', perPage: '25' },
    });
    expect(outcome.ok && outcome.value.items.map((student) => student.name)).toEqual(['Ana Pérez']);
    expect(outcome.ok && outcome.value.meta).toEqual({ page: 1, lastPage: 1, total: 1 });
  });

  it('sends the search, the inactivity and the order', async () => {
    const { client, calls } = clientWith({ status: 200, json: pageBody([]) });
    await listStudents(
      client,
      { page: 2, q: ' ana ', inactiveSince: '2026-10-01', sort: 'lastActivity' },
      SIGNAL,
    );
    expect(requestOf(calls[0]?.path).query).toEqual({
      page: '2',
      perPage: '25',
      q: 'ana',
      inactiveSince: '2026-10-01',
      sort: 'lastActivity',
    });
  });

  it('asks for the detail of one account, with the period when there is one', async () => {
    const { client, calls } = clientWith({
      status: 200,
      json: statsBody(studentDetailFactory.build()),
    });
    await getStudentDetail(
      client,
      12,
      { from: '2026-10-01', to: '2026-10-07', granularity: 'day' },
      SIGNAL,
    );
    expect(requestOf(calls[0]?.path)).toEqual({
      pathname: '/api/admin/stats/students/12',
      query: { from: '2026-10-01', to: '2026-10-07', granularity: 'day' },
    });
    expect(calls[0]?.headers['x-taller-user']).toBeUndefined();
  });

  it('pages the runs of one account with the cursor', async () => {
    const { client, calls } = clientWith({ status: 200, json: runsBody([]) });
    await listAccountRuns(client, 12, '019a0000-0000-7000-8000-000000000002', SIGNAL);
    expect(requestOf(calls[0]?.path)).toEqual({
      pathname: '/api/admin/runs',
      query: { user: '12', cursor: '019a0000-0000-7000-8000-000000000002' },
    });
  });
});
