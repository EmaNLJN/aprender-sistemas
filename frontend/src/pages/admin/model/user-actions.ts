import type { AdminUser, UserChange } from './types';

export type UserAction = 'disable' | 'enable' | 'promote' | 'demote' | 'delete' | 'reset-password';

export interface UserActionTexts {
  readonly button: string;
  readonly title: string;
  readonly body: readonly string[];
  readonly confirm: string;
  readonly pending: string;
  readonly done: string;
}

export const ACTION_SLOTS = ['status', 'role', 'delete', 'reset-password'] as const;
export const DELETE_ACKNOWLEDGEMENT = 'Entiendo que no se puede deshacer.';

const DISABLE_BODY =
  'No va a poder entrar, y su sesión abierta deja de funcionar en el próximo pedido. Sus ejecuciones en curso se cancelan, y su enlace de recuperación, si tenía uno, deja de valer. La podés rehabilitar cuando quieras.';
const DROPS_INVITATIONS = 'Las invitaciones pendientes que creó se borran.';
const DELETE_BODY =
  'Se borra la cuenta con todo lo que guardó en el servidor: el progreso, los intentos, el código y las importaciones. No se puede deshacer, y las copias de seguridad lo conservan un tiempo (el aviso de privacidad dice cuánto). Si la persona quiere sus datos, que los descargue antes desde «Tu cuenta».';

function canGetResetLink({ role, status }: AdminUser): boolean {
  return role === 'student' && status === 'active';
}

export function actionsFor(
  user: AdminUser,
  ownId: number,
  mailAvailable = false,
): readonly UserAction[] {
  if (user.id === ownId || user.status === 'deleting') return [];
  const statusAction = user.status === 'active' ? 'disable' : 'enable';
  const roleAction = user.role === 'admin' ? 'demote' : 'promote';
  const actions: UserAction[] = [statusAction, roleAction, 'delete'];
  if (mailAvailable && canGetResetLink(user)) actions.push('reset-password');
  return actions;
}

export function changeFor(action: Exclude<UserAction, 'delete' | 'reset-password'>): UserChange {
  switch (action) {
    case 'disable':
      return { status: 'disabled' };
    case 'enable':
      return { status: 'active' };
    case 'promote':
      return { role: 'admin' };
    case 'demote':
      return { role: 'student' };
  }
}

function textsFor(action: UserAction, { name, email, role }: AdminUser): UserActionTexts {
  switch (action) {
    case 'disable':
      return {
        button: `Deshabilitar a ${name}`,
        title: `¿Deshabilitar la cuenta de ${name}?`,
        body: role === 'admin' ? [DISABLE_BODY, DROPS_INVITATIONS] : [DISABLE_BODY],
        confirm: 'Deshabilitar',
        pending: 'Deshabilitando…',
        done: `La cuenta de ${name} quedó deshabilitada.`,
      };
    case 'enable':
      return {
        button: `Rehabilitar a ${name}`,
        title: `¿Rehabilitar la cuenta de ${name}?`,
        body: ['Vuelve a poder entrar con su contraseña.'],
        confirm: 'Rehabilitar',
        pending: 'Rehabilitando…',
        done: `La cuenta de ${name} está activa otra vez.`,
      };
    case 'promote':
      return {
        button: `Hacer admin a ${name}`,
        title: `¿Darle el rol de admin a ${name}?`,
        body: ['Va a poder administrar las cuentas y las invitaciones del taller, como vos.'],
        confirm: 'Hacer admin',
        pending: 'Guardando…',
        done: `${name} ahora es admin.`,
      };
    case 'demote':
      return {
        button: `Quitar admin a ${name}`,
        title: `¿Quitarle el rol de admin a ${name}?`,
        body: [`Deja de poder administrar el taller. ${DROPS_INVITATIONS}`],
        confirm: 'Quitar admin',
        pending: 'Guardando…',
        done: `${name} ya no es admin.`,
      };
    case 'delete':
      return {
        button: `Borrar la cuenta de ${name}`,
        title: `¿Borrar la cuenta de ${name}?`,
        body: role === 'admin' ? [DELETE_BODY, DROPS_INVITATIONS] : [DELETE_BODY],
        confirm: 'Borrar la cuenta',
        pending: 'Borrando…',
        done: '',
      };
    case 'reset-password':
      return {
        button: `Mandarle un enlace para elegir contraseña a ${name}`,
        title: `¿Mandarle a ${name} un enlace para elegir contraseña?`,
        body: [
          `Le llega por correo a ${email} y vence en 60 minutos. Hasta que elija otra, su contraseña de ahora sigue valiendo.`,
        ],
        confirm: 'Mandar el enlace',
        pending: 'Mandando…',
        done: `Le mandamos un enlace a ${email}. Vence en 60 minutos.`,
      };
  }
}

export function userActionTexts(action: UserAction, user: AdminUser): UserActionTexts {
  const texts = textsFor(action, user);
  return { ...texts, body: [`${user.name} · ${user.email}`, ...texts.body] };
}
