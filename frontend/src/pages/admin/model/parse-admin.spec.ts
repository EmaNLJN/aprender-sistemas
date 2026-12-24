import { describe, expect, it } from 'vitest';
import { adminInvitationBodyFactory, adminUserBodyFactory, pageBody } from './admin.factory';
import {
  parseAdminInvitation,
  parseAdminUser,
  parseDeletion,
  parseInviteEntries,
  parsePage,
} from './parse-admin';

describe('parseAdminUser', () => {
  it('keeps what the table shows and drops the rest of the published account', () => {
    const body = adminUserBodyFactory.build({
      id: 12,
      name: 'Ana Pérez',
      email: 'ana@x.com',
      emailVerified: false,
    });
    expect(parseAdminUser(body)).toEqual({
      id: 12,
      name: 'Ana Pérez',
      email: 'ana@x.com',
      role: 'student',
      status: 'active',
      emailVerified: false,
      createdAt: '2026-10-05T12:00:00.000Z',
    });
  });

  it('rejects a status or a role outside the contract', () => {
    expect(parseAdminUser({ ...adminUserBodyFactory.build(), status: 'banned' })).toBeNull();
    expect(parseAdminUser({ ...adminUserBodyFactory.build(), role: 'teacher' })).toBeNull();
  });
});

describe('parseAdminInvitation', () => {
  it('keeps the name of whoever invited, or null for the console', () => {
    const fromConsole = adminInvitationBodyFactory.build({ id: 7, invitedBy: null, expired: true });
    expect(parseAdminInvitation(fromConsole)).toMatchObject({
      id: 7,
      invitedBy: null,
      expired: true,
    });
    const fromOlga = adminInvitationBodyFactory.build({ invitedBy: { id: 1, name: 'Olga Ruiz' } });
    expect(parseAdminInvitation(fromOlga)?.invitedBy).toBe('Olga Ruiz');
  });

  it('rejects an inviter without a name', () => {
    const body = { ...adminInvitationBodyFactory.build(), invitedBy: { id: 1 } };
    expect(parseAdminInvitation(body)).toBeNull();
  });
});

describe('parsePage', () => {
  it('reads the items and the meta of the page', () => {
    const body = pageBody(adminUserBodyFactory.buildList(2), 2, 3, 52);
    expect(parsePage(body, parseAdminUser)?.meta).toEqual({ page: 2, lastPage: 3, total: 52 });
    expect(parsePage(body, parseAdminUser)?.items).toHaveLength(2);
  });

  it('rejects the whole page when one item is not an account', () => {
    const body = pageBody([adminUserBodyFactory.build(), { id: 'x' }]);
    expect(parsePage(body, parseAdminUser)).toBeNull();
  });
});

describe('parseInviteEntries', () => {
  it('keeps one entry per email, with the link only where the server sent it', () => {
    const body = {
      data: [
        { email: 'ana@x.com', result: 'user_exists' },
        {
          email: 'beto@x.com',
          result: 'created',
          expiresAt: '2026-10-12T12:00:00.000Z',
          url: 'http://localhost:8080/#invitacion=abc',
        },
      ],
    };
    expect(parseInviteEntries(body)).toEqual([
      { email: 'ana@x.com', result: 'user_exists', link: null },
      {
        email: 'beto@x.com',
        result: 'created',
        link: {
          email: 'beto@x.com',
          url: 'http://localhost:8080/#invitacion=abc',
          expiresAt: '2026-10-12T12:00:00.000Z',
        },
      },
    ]);
  });

  it('rejects a result that the contract does not have', () => {
    expect(parseInviteEntries({ data: [{ email: 'ana@x.com', result: 'sent' }] })).toBeNull();
  });
});

describe('parseDeletion', () => {
  it('reads the status and the message of the 202', () => {
    const message =
      'Se está borrando la cuenta con todo lo que guardó: el progreso, los intentos, el código y las importaciones. No se puede deshacer.';
    expect(parseDeletion({ data: { id: 12, status: 'deleting' }, message })).toEqual({
      status: 'deleting',
      message,
    });
  });
});
