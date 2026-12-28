import { describe, expect, it } from 'vitest';
import type { AdminUser } from './types';
import { actionsFor, userActionTexts } from './user-actions';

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

describe('the actions with mail', () => {
  it('offers the reset link last, only to an active student and only with mail', () => {
    expect(actionsFor(ANA, OWN_ID, true)).toEqual([
      'disable',
      'promote',
      'delete',
      'reset-password',
    ]);
    expect(actionsFor(ANA, OWN_ID)).toEqual(['disable', 'promote', 'delete']);
    expect(actionsFor({ ...ANA, role: 'admin' }, OWN_ID, true)).not.toContain('reset-password');
    expect(actionsFor({ ...ANA, status: 'disabled' }, OWN_ID, true)).not.toContain(
      'reset-password',
    );
  });

  it('names the person in the reset link and says where it goes and for how long', () => {
    expect(userActionTexts('reset-password', ANA)).toMatchObject({
      button: 'Mandarle un enlace para elegir contraseña a Ana Pérez',
      confirm: 'Mandar el enlace',
      pending: 'Mandando…',
      done: 'Le mandamos un enlace a ana@x.com. Vence en 60 minutos.',
    });
  });
});
