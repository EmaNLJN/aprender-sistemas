import { expect, type Page } from '@playwright/test';
import type { ApiDouble } from '../fixtures/api-double';
import { documentWasReloaded, markDocument } from './document-marker';

export const ACCOUNT_MESSAGES = {
  password_confirmation_required: 'Confirmá tu contraseña para continuar.',
  last_admin: 'Tiene que quedar al menos un admin activo.',
} as const;

export const DELETION_MESSAGE =
  'Se está borrando tu cuenta con todo lo que guardó: el progreso, los intentos, el código y las importaciones. No se puede deshacer.';

export const DELETION_UNKNOWN =
  'No pudimos saber si el taller recibió el pedido: puede que tu cuenta ya se esté borrando. Recargá la página para comprobarlo.';

export const DELETION_NOT_RESET =
  'No es «Borrar todo» de Método, que borra tu progreso y conserva la cuenta. También se borra lo que tu cuenta guardó en este navegador.';

export const CONFIRMED_MISMATCH = 'La confirmación de contraseña no coincide.';

export const EXPORT_FILE = {
  name: 'taller-41-20261028.json',
  text: '{\n  "format": "taller-export-2",\n  "exportedAt": "2026-10-28T15:30:00.000Z",\n  "account": {"id": 41, "name": "Ana Pérez", "email": "ana@x.com"},\n  "progress": {"exercises": []},\n  "attempts": [],\n  "imports": []\n}\n',
} as const;

export function accountError(code: keyof typeof ACCOUNT_MESSAGES) {
  return { message: ACCOUNT_MESSAGES[code], code };
}

export function answerConfirmation(api: ApiDouble): void {
  api.on('POST /api/auth/confirm-password', () => ({ status: 201, json: {} }));
}

export function answerExport(api: ApiDouble): void {
  api.on('POST /api/me/export', () => ({
    status: 200,
    contentType: 'application/json',
    headers: {
      'Content-Disposition': `attachment; filename="${EXPORT_FILE.name}"`,
      'Cache-Control': 'no-store',
    },
    body: EXPORT_FILE.text,
  }));
}

export function answerDeletion(api: ApiDouble): void {
  api.on('DELETE /api/me', () => {
    api.account = null;
    return { status: 202, json: { data: { status: 'deleting' }, message: DELETION_MESSAGE } };
  });
}

// observeReload can settle on the old document when the reload starts after the action returns.
export async function reloadThrough(page: Page, action: () => Promise<void>): Promise<void> {
  await markDocument(page);
  await Promise.all([
    page.waitForEvent('framenavigated', (frame) => frame === page.mainFrame()),
    action(),
  ]);
  await page.waitForLoadState('load');
  expect(await documentWasReloaded(page)).toBe(true);
}
