import { screen } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ActionResult, DialogStart } from '../model/types';
import ActionDialog from './ActionDialog';
import { OLGA, renderAdmin, signInWithMail, stubDialogs } from './render-admin';

const MAIL_UNAVAILABLE = {
  kind: 'failed',
  failure: {
    kind: 'response',
    status: 503,
    code: 'mail_unavailable',
    message: 'El taller no puede mandar correos por ahora.',
    fieldErrors: {},
    retryAfterSeconds: 3600,
  },
} as const satisfies ActionResult;
const LOCKED = {
  kind: 'failed',
  failure: {
    kind: 'response',
    status: 423,
    code: 'password_confirmation_required',
    message: 'Confirmá tu contraseña para continuar.',
    fieldErrors: {},
    retryAfterSeconds: null,
  },
} as const satisfies ActionResult;
const RESEND: DialogStart = {
  kind: 'confirm',
  title: '¿Reenviar por correo la invitación de root@x.com?',
  confirmation: {
    body: ['El enlace anterior deja de valer, y le mandamos uno nuevo por correo.'],
    confirmLabel: 'Reenviar por correo',
    pendingLabel: 'Generando…',
  },
};

beforeAll(stubDialogs);
beforeEach(() => signInWithMail());

describe('the dialog without mail', () => {
  it('shows the message of a 503 with the way of the link and lets the action be sent again', async () => {
    const send = vi.fn<() => Promise<ActionResult>>().mockResolvedValue(MAIL_UNAVAILABLE);
    const { user } = renderAdmin(
      <ActionDialog
        adminId={OLGA.id}
        start={RESEND}
        notFoundMessage=""
        send={send}
        onFinish={vi.fn()}
      />,
      [],
    );
    await user.click(screen.getByRole('button', { name: 'Reenviar por correo' }));
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('El taller no puede mandar correos por ahora.');
    expect(alert).toHaveTextContent('Usá un enlace para copiar.');
    expect(screen.getByRole('button', { name: 'Reenviar por correo' })).toBeEnabled();
  });

  it('uses the way it receives when the link cannot be copied from here', async () => {
    const send = vi.fn<() => Promise<ActionResult>>().mockResolvedValue(MAIL_UNAVAILABLE);
    const { user } = renderAdmin(
      <ActionDialog
        adminId={OLGA.id}
        start={RESEND}
        notFoundMessage=""
        withoutMail="Generá el enlace con la consola."
        send={send}
        onFinish={vi.fn()}
      />,
      [],
    );
    await user.click(screen.getByRole('button', { name: 'Reenviar por correo' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Generá el enlace con la consola.');
    expect(screen.getByRole('alert')).not.toHaveTextContent('Usá un enlace para copiar.');
  });

  it('shows a 503 after the password once, without asking for it again nor repeating', async () => {
    const send = vi
      .fn<() => Promise<ActionResult>>()
      .mockResolvedValueOnce(LOCKED)
      .mockResolvedValueOnce(MAIL_UNAVAILABLE);
    const { user } = renderAdmin(
      <ActionDialog
        adminId={OLGA.id}
        start={RESEND}
        notFoundMessage=""
        send={send}
        onFinish={vi.fn()}
      />,
      [{ status: 201, json: {} }],
    );
    await user.click(screen.getByRole('button', { name: 'Reenviar por correo' }));
    await user.type(screen.getByLabelText('Tu contraseña'), 'una frase larga para el taller');
    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'El taller no puede mandar correos por ahora.',
    );
    expect(screen.queryByLabelText('Tu contraseña')).toBeNull();
    expect(send).toHaveBeenCalledTimes(2);
  });
});
