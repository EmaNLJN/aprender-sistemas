import { describe, expect, it } from 'vitest';
import type { AdminUser } from './types';
import { actionsFor, changeFor, userActionTexts } from './user-actions';

const ANA: AdminUser = {
  id: 12,
  name: 'Ana Pérez',
  email: 'ana@x.com',
  role: 'student',
  status: 'active',
  emailVerified: true,
  createdAt: '2026-10-05T12:00:00.000Z',
};
const OWN_ID = 1;

describe('actionsFor', () => {
  it('offers nothing on the own account or on one being deleted', () => {
    expect(actionsFor({ ...ANA, id: OWN_ID, role: 'admin' }, OWN_ID)).toEqual([]);
    expect(actionsFor({ ...ANA, status: 'deleting' }, OWN_ID)).toEqual([]);
  });

  it('offers the status, the role and the deletion, in that order', () => {
    expect(actionsFor(ANA, OWN_ID)).toEqual(['disable', 'promote', 'delete']);
    expect(actionsFor({ ...ANA, role: 'admin', status: 'disabled' }, OWN_ID)).toEqual([
      'enable',
      'demote',
      'delete',
    ]);
  });
});

describe('changeFor', () => {
  it('sends one field of the contract per action', () => {
    expect(changeFor('disable')).toEqual({ status: 'disabled' });
    expect(changeFor('enable')).toEqual({ status: 'active' });
    expect(changeFor('promote')).toEqual({ role: 'admin' });
    expect(changeFor('demote')).toEqual({ role: 'student' });
  });
});

describe('userActionTexts', () => {
  it('names the person in the button, the title and the result', () => {
    expect(userActionTexts('disable', ANA)).toMatchObject({
      button: 'Deshabilitar a Ana Pérez',
      title: '¿Deshabilitar la cuenta de Ana Pérez?',
      confirm: 'Deshabilitar',
      pending: 'Deshabilitando…',
      done: 'La cuenta de Ana Pérez quedó deshabilitada.',
    });
    expect(userActionTexts('delete', ANA).button).toBe('Borrar la cuenta de Ana Pérez');
  });

  it('warns that disabling an admin drops the invitations they created', () => {
    expect(userActionTexts('disable', ANA).body).toHaveLength(1);
    expect(userActionTexts('disable', { ...ANA, role: 'admin' }).body[1]).toBe(
      'Las invitaciones pendientes que creó se borran.',
    );
  });
});
