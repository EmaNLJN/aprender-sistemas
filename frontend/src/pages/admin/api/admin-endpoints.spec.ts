import { describe, expect, it } from 'vitest';
import { createApiClient, type ApiClient } from '../../../shared/api/http';
import { createFakeFetch, type FakeReply } from '../../../shared/api/http/fake-fetch';
import { adminInvitationBodyFactory, adminUserBodyFactory, pageBody } from '../model/admin.factory';
import {
  changeUser,
  deleteUser,
  invite,
  listInvitations,
  listUsers,
  resendInvitation,
  revokeInvitation,
} from './admin-endpoints';

const OLGA_ID = 1;
const NEVER = new AbortController().signal;

function clientWith(replies: readonly (FakeReply | 'network-error')[]) {
  const fake = createFakeFetch(replies);
  const client = createApiClient({ fetch: fake.fetch, readCookies: () => 'XSRF-TOKEN=abc' });
  return { client, calls: fake.calls };
}

describe('the lists', () => {
  it('asks for the accounts with the page, 25 per page and only the filters in use', async () => {
    const { client, calls } = clientWith([{ status: 200, json: pageBody([]) }]);
    await listUsers(client, { page: 1, q: '  ana ', role: '', status: 'disabled' }, NEVER);
    const url = new URL(calls[0]?.path ?? '', 'http://taller');
    expect(url.pathname).toBe('/api/admin/users');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      page: '1',
      perPage: '25',
      q: 'ana',
      status: 'disabled',
    });
    expect(calls[0]?.headers['x-taller-user']).toBeUndefined();
  });

  it('lets the request of the accounts be aborted', async () => {
    const signals: unknown[] = [];
    const fake = createFakeFetch([{ status: 200, json: pageBody([]) }]);
    const client = createApiClient({
      fetch: (path, init) => {
        signals.push(init.signal);
        return fake.fetch(path, init);
      },
      readCookies: () => '',
    });
    await listUsers(client, { page: 1, q: '', role: '', status: '' }, NEVER);
    expect(signals).toEqual([NEVER]);
  });

  it('asks for the invitations with their own filters', async () => {
    const body = pageBody(adminInvitationBodyFactory.buildList(1));
    const fake = createFakeFetch([{ status: 200, json: body }]);
    const controller = new AbortController();
    const signals: unknown[] = [];
    const client = createApiClient({
      fetch: (path, init) => {
        signals.push(init.signal);
        return fake.fetch(path, init);
      },
      readCookies: () => 'XSRF-TOKEN=abc',
    });
    const outcome = await listInvitations(
      client,
      { page: 2, role: 'admin', state: 'pending' },
      controller.signal,
    );
    expect(signals).toEqual([controller.signal]);
    const url = new URL(fake.calls[0]?.path ?? '', 'http://taller');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      page: '2',
      perPage: '25',
      role: 'admin',
      state: 'pending',
    });
    expect(outcome.ok && outcome.value.items).toHaveLength(1);
  });

  it('turns a page without the shape of the contract into an unexpected answer', async () => {
    const { client } = clientWith([{ status: 200, json: { data: 'x' } }]);
    expect(await listUsers(client, { page: 1, q: '', role: '', status: '' }, NEVER)).toEqual({
      ok: false,
      failure: { kind: 'unexpected', status: 200 },
    });
  });
});

describe('the actions on an account', () => {
  it('changes one field with PATCH and X-Taller-User, and returns the account of the server', async () => {
    const changed = adminUserBodyFactory.build({ id: 12, status: 'disabled' });
    const { client, calls } = clientWith([{ status: 200, json: { data: changed } }]);
    const outcome = await changeUser(client, OLGA_ID, 12, { status: 'disabled' });
    expect(calls[0]).toMatchObject({
      method: 'PATCH',
      path: '/api/admin/users/12',
      body: { status: 'disabled' },
    });
    expect(calls[0]?.headers['x-taller-user']).toBe('1');
    expect(outcome.ok && outcome.value.status).toBe('disabled');
  });

  it('deletes with DELETE and reads the 202', async () => {
    const message =
      'Se está borrando la cuenta con todo lo que guardó: el progreso, los intentos, el código y las importaciones. No se puede deshacer.';
    const { client, calls } = clientWith([
      { status: 202, json: { data: { id: 12, status: 'deleting' }, message } },
    ]);
    expect(await deleteUser(client, OLGA_ID, 12)).toEqual({
      ok: true,
      value: { status: 'deleting', message },
    });
    expect(calls[0]).toMatchObject({
      method: 'DELETE',
      path: '/api/admin/users/12',
      body: undefined,
    });
  });

  it('passes the 409 of the last admin to whoever asked', async () => {
    const lastAdmin = { message: 'Tiene que quedar al menos un admin activo.', code: 'last_admin' };
    const { client } = clientWith([{ status: 409, json: lastAdmin }]);
    expect(await changeUser(client, OLGA_ID, 2, { role: 'student' })).toMatchObject({
      ok: false,
      failure: { kind: 'response', status: 409, code: 'last_admin' },
    });
  });
});

describe('a change whose answer is lost', () => {
  it.each([
    ['changing', (client: ApiClient) => changeUser(client, OLGA_ID, 2, { role: 'admin' })],
    ['deleting', (client: ApiClient) => deleteUser(client, OLGA_ID, 2)],
    ['resending', (client: ApiClient) => resendInvitation(client, OLGA_ID, 5)],
    ['revoking', (client: ApiClient) => revokeInvitation(client, OLGA_ID, 5)],
  ])('is marked as maybe done when %s', async (_, change) => {
    const { client, calls } = clientWith(['network-error']);
    expect(await change(client)).toEqual({
      ok: false,
      failure: { kind: 'network', unconfirmed: true },
    });
    expect(calls[0]?.headers['x-taller-user']).toBe('1');
  });

  it('is not marked when a list does not load', async () => {
    const { client } = clientWith(['network-error']);
    expect(await listUsers(client, { page: 1, q: '', role: '', status: '' }, NEVER)).toEqual({
      ok: false,
      failure: { kind: 'network' },
    });
  });
});

describe('the invitations', () => {
  it('invites the emails in the written order, by link', async () => {
    const { client, calls } = clientWith([{ status: 200, json: { data: [] } }]);
    await invite(client, OLGA_ID, ['b@x.com', 'a@x.com'], 'admin');
    expect(calls[0]).toMatchObject({
      method: 'POST',
      path: '/api/admin/invitations',
      body: { emails: ['b@x.com', 'a@x.com'], role: 'admin', delivery: 'link' },
    });
    expect(calls[0]?.headers['x-taller-user']).toBe('1');
  });

  it('resends by link and returns the new link', async () => {
    const data = {
      id: 5,
      email: 'beto@x.com',
      role: 'student',
      delivery: 'link',
      expiresAt: '2026-10-12T12:00:00.000Z',
      url: 'http://localhost:8080/#invitacion=nuevo',
    };
    const { client, calls } = clientWith([{ status: 200, json: { data } }]);
    expect(await resendInvitation(client, OLGA_ID, 5)).toEqual({
      ok: true,
      value: {
        email: 'beto@x.com',
        url: 'http://localhost:8080/#invitacion=nuevo',
        expiresAt: '2026-10-12T12:00:00.000Z',
      },
    });
    expect(calls[0]).toMatchObject({
      path: '/api/admin/invitations/5/resend',
      body: { delivery: 'link' },
    });
  });

  it('revokes with DELETE and accepts the 204', async () => {
    const { client, calls } = clientWith([{ status: 204 }]);
    expect(await revokeInvitation(client, OLGA_ID, 5)).toEqual({ ok: true, value: true });
    expect(calls[0]).toMatchObject({ method: 'DELETE', path: '/api/admin/invitations/5' });
  });
});
