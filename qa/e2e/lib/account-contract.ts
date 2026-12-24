export const ACCOUNT_MESSAGES = {
  password_confirmation_required: 'Confirmá tu contraseña para continuar.',
  last_admin: 'Tiene que quedar al menos un admin activo.',
} as const;

export const DELETION_MESSAGE =
  'Se está borrando tu cuenta con todo lo que guardó: el progreso, los intentos, el código y las importaciones. No se puede deshacer.';

export const CONFIRMED_MISMATCH = 'La confirmación de contraseña no coincide.';

export const EXPORT_FILE = {
  name: 'taller-41-20261028.json',
  text: '{\n  "format": "taller-export-2",\n  "exportedAt": "2026-10-28T15:30:00.000Z",\n  "account": {"id": 41, "name": "Ana Pérez", "email": "ana@x.com"},\n  "progress": {"exercises": []},\n  "attempts": [],\n  "imports": []\n}\n',
} as const;

export function accountError(code: keyof typeof ACCOUNT_MESSAGES) {
  return { message: ACCOUNT_MESSAGES[code], code };
}
