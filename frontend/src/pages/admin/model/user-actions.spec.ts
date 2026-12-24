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

  const DISABLE =
    'No va a poder entrar, y su sesión abierta deja de funcionar en el próximo pedido. Sus ejecuciones en curso se cancelan, y su enlace de recuperación, si tenía uno, deja de valer. La podés rehabilitar cuando quieras.';

  it.each([
    [
      'disable',
      '¿Deshabilitar la cuenta de Ana Pérez?',
      'La cuenta de Ana Pérez quedó deshabilitada.',
      [DISABLE],
    ],
    [
      'enable',
      '¿Rehabilitar la cuenta de Ana Pérez?',
      'La cuenta de Ana Pérez está activa otra vez.',
      ['Vuelve a poder entrar con su contraseña.'],
    ],
    [
      'promote',
      '¿Darle el rol de admin a Ana Pérez?',
      'Ana Pérez ahora es admin.',
      ['Va a poder administrar las cuentas y las invitaciones del taller, como vos.'],
    ],
    [
      'demote',
      '¿Quitarle el rol de admin a Ana Pérez?',
      'Ana Pérez ya no es admin.',
      ['Deja de poder administrar el taller. Las invitaciones pendientes que creó se borran.'],
    ],
    [
      'delete',
      '¿Borrar la cuenta de Ana Pérez?',
      '',
      [
        'Se borra la cuenta con todo lo que guardó en el servidor: el progreso, los intentos, el código y las importaciones. No se puede deshacer, y las copias de seguridad lo conservan un tiempo (el aviso de privacidad dice cuánto). Si la persona quiere sus datos, que los descargue antes desde «Tu cuenta».',
      ],
    ],
  ] as const)('says which account and what happens on %s', (action, title, done, body) => {
    expect(userActionTexts(action, ANA)).toMatchObject({
      title,
      done,
      body: ['Ana Pérez · ana@x.com', ...body],
    });
  });

  it('warns that deleting an admin drops the invitations they created', () => {
    expect(userActionTexts('delete', { ...ANA, role: 'admin' }).body[2]).toBe(
      'Las invitaciones pendientes que creó se borran.',
    );
  });

  it('warns that disabling an admin drops the invitations they created', () => {
    expect(userActionTexts('disable', ANA).body).toHaveLength(2);
    expect(userActionTexts('disable', { ...ANA, role: 'admin' }).body[2]).toBe(
      'Las invitaciones pendientes que creó se borran.',
    );
  });
});
