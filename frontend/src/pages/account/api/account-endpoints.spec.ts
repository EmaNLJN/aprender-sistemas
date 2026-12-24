import { describe, expect, it } from 'vitest';
import { createApiClient } from '../../../shared/api/http';
import { apiErrorBodyFactory } from '../../../shared/api/http/api-error.factory';
import { createFakeFetch, type FakeReply } from '../../../shared/api/http/fake-fetch';
import { changePassword, deleteAccount, exportAccountData } from './account-endpoints';

const ANA_ID = 41;
const FILE = '{\n  "format": "taller-export-2",\n  "account": {"name": "Ana Pérez"}\n}\n';
const CHANGE = {
  current_password: 'una frase larga para el taller',
  password: 'otra frase larga para cambiar',
  password_confirmation: 'otra frase larga para cambiar',
};

function clientWith(replies: readonly FakeReply[]) {
  const fake = createFakeFetch(replies);
  const client = createApiClient({ fetch: fake.fetch, readCookies: () => 'XSRF-TOKEN=abc' });
  return { client, calls: fake.calls };
}

describe('changePassword', () => {
  it('sends the three fields with PUT and X-Taller-User, and accepts the 200', async () => {
    const { client, calls } = clientWith([{ status: 200, json: { data: { id: ANA_ID } } }]);
    expect(await changePassword(client, ANA_ID, CHANGE)).toEqual({ ok: true, value: true });
    expect(calls[0]).toMatchObject({ method: 'PUT', path: '/api/me/password', body: CHANGE });
    expect(calls[0]?.headers['x-taller-user']).toBe('41');
  });

  it('gives back the failure of a refused current password', async () => {
    const body = apiErrorBodyFactory.build({
      message: 'El email o la contraseña no son correctos.',
      code: 'auth_failed',
    });
    const { client } = clientWith([{ status: 422, json: body }]);
    expect(await changePassword(client, ANA_ID, CHANGE)).toMatchObject({
      ok: false,
      failure: { kind: 'response', status: 422, code: 'auth_failed' },
    });
  });
});

describe('exportAccountData', () => {
  it('downloads with POST and X-Taller-User, with the name and the bytes of the file', async () => {
    const { client, calls } = clientWith([
      {
        status: 200,
        text: FILE,
        headers: {
          'Content-Type': 'application/json',
          'Content-Disposition': 'attachment; filename="taller-41-20261028.json"',
        },
      },
    ]);
    const result = await exportAccountData(client, ANA_ID);
    if (!result.ok) throw new Error('the export failed');
    expect(result.value.filename).toBe('taller-41-20261028.json');
    expect(new Uint8Array(await result.value.blob.arrayBuffer())).toEqual(
      new TextEncoder().encode(FILE),
    );
    expect(calls[0]).toMatchObject({ method: 'POST', path: '/api/me/export' });
    expect(calls[0]?.headers['x-taller-user']).toBe('41');
  });

  it('names the file taller-datos.json when the answer brings no name', async () => {
    const { client } = clientWith([{ status: 200, text: FILE }]);
    const result = await exportAccountData(client, ANA_ID);
    expect(result.ok ? result.value.filename : null).toBe('taller-datos.json');
  });

  it.each([
    ['a page of a wifi portal', '<!DOCTYPE html><title>Portal</title>'],
    ['a cut JSON', '{"format":"taller-export-2","attempts":[{"id":1}'],
    ['a list', '[{"format":"taller-export-2"}]'],
    ['an object without a format', '{"message":"Algo salió mal.","code":"server_error"}'],
    ['a format that is not text', '{"format":2}'],
  ])('gives an unexpected failure, and no file, for %s', async (_name, text) => {
    const { client } = clientWith([{ status: 200, text }]);
    expect(await exportAccountData(client, ANA_ID)).toEqual({
      ok: false,
      failure: { kind: 'unexpected', status: 200 },
    });
  });

  it('gives back the failure of an expired confirmation', async () => {
    const { client } = clientWith([
      {
        status: 423,
        json: {
          message: 'Confirmá tu contraseña para continuar.',
          code: 'password_confirmation_required',
        },
      },
    ]);
    expect(await exportAccountData(client, ANA_ID)).toMatchObject({
      ok: false,
      failure: { kind: 'response', status: 423 },
    });
  });
});

describe('deleteAccount', () => {
  it('deletes with DELETE and X-Taller-User, without a body, and gives the message of the 202', async () => {
    const { client, calls } = clientWith([
      { status: 202, json: { data: { status: 'deleting' }, message: 'Mensaje del servidor.' } },
    ]);
    expect(await deleteAccount(client, ANA_ID)).toEqual({
      ok: true,
      value: 'Mensaje del servidor.',
    });
    expect(calls[0]).toMatchObject({ method: 'DELETE', path: '/api/me', body: undefined });
    expect(calls[0]?.headers['x-taller-user']).toBe('41');
  });

  it('gives null when the 202 brings no message', async () => {
    const { client } = clientWith([{ status: 202, json: { data: { status: 'deleting' } } }]);
    expect(await deleteAccount(client, ANA_ID)).toEqual({ ok: true, value: null });
  });

  it('gives back the failure of the only admin', async () => {
    const { client } = clientWith([
      {
        status: 409,
        json: { message: 'Tiene que quedar al menos un admin activo.', code: 'last_admin' },
      },
    ]);
    expect(await deleteAccount(client, ANA_ID)).toMatchObject({
      ok: false,
      failure: { kind: 'response', status: 409, code: 'last_admin' },
    });
  });
});
