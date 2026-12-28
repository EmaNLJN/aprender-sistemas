import { screen, within } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { adminInvitationBodyFactory, pageBody } from '../model/admin.factory';
import InvitationsSection from './InvitationsSection';
import { OLGA, pathsOf, renderAdmin, signInAs, signInWithMail, stubDialogs } from './render-admin';

const NOT_SENT = adminInvitationBodyFactory.build({
  id: 8,
  email: 'beto@x.com',
  delivery: 'email',
  sendFailedAt: '2026-10-06T12:00:00.000Z',
});
const ON_ITS_WAY = adminInvitationBodyFactory.build({
  id: 9,
  email: 'carla@x.com',
  delivery: 'email',
});
const BY_LINK = adminInvitationBodyFactory.build({ id: 10, email: 'dani@x.com' });
const EXPIRES_AT = '2026-10-12T12:00:00.000Z';
const MAIL_UNAVAILABLE = {
  status: 503,
  headers: { 'Retry-After': '3600' },
  json: { message: 'El taller no puede mandar correos por ahora.', code: 'mail_unavailable' },
};

function inviteForm() {
  return within(screen.getByRole('form', { name: 'Invitar' }));
}

function renderSection(replies: Parameters<typeof renderAdmin>[1]) {
  return renderAdmin(<InvitationsSection ownId={OLGA.id} />, replies);
}

beforeAll(stubDialogs);
beforeEach(() => signInWithMail());

describe('inviting with mail', () => {
  it('offers the delivery, by mail first, and drops the texts of the workshop without mail', async () => {
    renderSection([{ status: 200, json: pageBody([]) }]);
    expect(inviteForm().getByLabelText('Entrega')).toHaveValue('email');
    expect(
      screen.queryByText(
        'El taller todavía no manda correos: copiá cada enlace y entregáselo a su persona.',
      ),
    ).toBeNull();
    expect(screen.queryByText(/taller:password-reset-link/)).toBeNull();
  });

  it('invites by mail and says that each invitation goes by mail, without links', async () => {
    const { user, calls } = renderSection([
      { status: 200, json: pageBody([]) },
      {
        status: 200,
        json: {
          data: [
            { email: 'beto@x.com', result: 'created', expiresAt: EXPIRES_AT },
            { email: 'ana@x.com', result: 'rate_limited' },
            { email: 'eva@x.com', result: 'invitation_pending' },
          ],
        },
      },
      { status: 200, json: pageBody([]) },
    ]);
    await user.type(screen.getByLabelText('Emails'), 'beto@x.com ana@x.com eva@x.com');
    await user.click(screen.getByRole('button', { name: 'Crear las invitaciones' }));
    expect(calls[1]?.body).toEqual({
      emails: ['beto@x.com', 'ana@x.com', 'eva@x.com'],
      role: 'student',
      delivery: 'email',
    });
    const result = await screen.findByRole('dialog', { name: 'Resultado' });
    expect(result).toHaveTextContent(
      'beto@x.com · Invitación creada. Le llega por correo. Vence el',
    );
    expect(result).toHaveTextContent(
      'ana@x.com · No salió: llegaste al tope de 300 correos en 24 horas. Probá más tarde o usá un enlace.',
    );
    expect(result).toHaveTextContent(
      'eva@x.com · Ya tiene una invitación vigente. Si la perdió, reenviala por correo o pasala a enlace.',
    );
    expect(within(result).queryByRole('textbox')).toBeNull();
    expect(result).not.toHaveTextContent('Copiá los enlaces ahora');
  });

  it('keeps the emails that the cap stopped, with their role, to send them again', async () => {
    const { user } = renderSection([
      { status: 200, json: pageBody([]) },
      {
        status: 200,
        json: {
          data: [
            { email: 'beto@x.com', result: 'created', expiresAt: EXPIRES_AT },
            { email: 'ana@x.com', result: 'rate_limited' },
            { email: 'eva@x.com', result: 'rate_limited' },
          ],
        },
      },
      { status: 200, json: pageBody([]) },
    ]);
    await user.type(screen.getByLabelText('Emails'), 'beto@x.com ana@x.com eva@x.com');
    await user.selectOptions(inviteForm().getByLabelText('Rol'), 'admin');
    await user.click(screen.getByRole('button', { name: 'Crear las invitaciones' }));
    await user.click(await screen.findByRole('button', { name: 'Listo' }));
    expect(screen.getByLabelText('Emails')).toHaveValue('ana@x.com\neva@x.com');
    expect(inviteForm().getByLabelText('Rol')).toHaveValue('admin');
  });

  it('keeps the delivery for the next batch, and goes back to inviting students', async () => {
    const { user } = renderSection([
      { status: 200, json: pageBody([]) },
      { status: 200, json: { data: [{ email: 'beto@x.com', result: 'user_exists' }] } },
      { status: 200, json: pageBody([]) },
    ]);
    await user.type(screen.getByLabelText('Emails'), 'beto@x.com');
    await user.selectOptions(inviteForm().getByLabelText('Rol'), 'admin');
    await user.selectOptions(inviteForm().getByLabelText('Entrega'), 'link');
    await user.click(screen.getByRole('button', { name: 'Crear las invitaciones' }));
    await user.click(await screen.findByRole('button', { name: 'Listo' }));
    expect(screen.getByLabelText('Emails')).toHaveValue('');
    expect(inviteForm().getByLabelText('Rol')).toHaveValue('student');
    expect(inviteForm().getByLabelText('Entrega')).toHaveValue('link');
  });

  it('repeats the batch by mail once the password is confirmed', async () => {
    const { user, calls } = renderSection([
      { status: 200, json: pageBody([]) },
      {
        status: 423,
        json: {
          message: 'Confirmá tu contraseña para continuar.',
          code: 'password_confirmation_required',
        },
      },
      { status: 201, json: {} },
      { status: 200, json: { data: [{ email: 'root@x.com', result: 'user_exists' }] } },
      { status: 200, json: pageBody([]) },
    ]);
    await user.type(screen.getByLabelText('Emails'), 'root@x.com');
    await user.selectOptions(inviteForm().getByLabelText('Rol'), 'admin');
    await user.click(screen.getByRole('button', { name: 'Crear las invitaciones' }));
    await user.type(
      await screen.findByLabelText('Tu contraseña'),
      'una frase larga para el taller',
    );
    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    await screen.findByRole('dialog', { name: 'Resultado' });
    const batch = { emails: ['root@x.com'], role: 'admin', delivery: 'email' };
    expect(calls[1]?.body).toEqual(batch);
    expect(calls[3]?.body).toEqual(batch);
  });

  it('invites by link when asked to', async () => {
    const { user, calls } = renderSection([
      { status: 200, json: pageBody([]) },
      { status: 200, json: { data: [] } },
      { status: 200, json: pageBody([]) },
    ]);
    await user.type(screen.getByLabelText('Emails'), 'beto@x.com');
    await user.selectOptions(inviteForm().getByLabelText('Entrega'), 'link');
    await user.click(screen.getByRole('button', { name: 'Crear las invitaciones' }));
    expect(calls[1]?.body).toMatchObject({ delivery: 'link' });
  });

  it('shows the 503 with the way of the link, keeps the emails and creates nothing', async () => {
    const { user } = renderSection([{ status: 200, json: pageBody([]) }, MAIL_UNAVAILABLE]);
    await user.type(screen.getByLabelText('Emails'), 'beto@x.com');
    await user.click(screen.getByRole('button', { name: 'Crear las invitaciones' }));
    const alert = await inviteForm().findByRole('alert');
    expect(alert).toHaveTextContent('El taller no puede mandar correos por ahora.');
    expect(alert).toHaveTextContent('Usá un enlace para copiar.');
    expect(alert).not.toHaveTextContent('Puede que');
    expect(screen.queryByRole('dialog', { name: 'Resultado' })).toBeNull();
    expect(screen.getByLabelText('Emails')).toHaveValue('beto@x.com');
    expect(screen.getByRole('button', { name: 'Crear las invitaciones' })).toBeEnabled();
  });
});

describe('the list with mail', () => {
  it('says whether each mail went out and offers to resend by mail or to turn into a link', async () => {
    renderSection([{ status: 200, json: pageBody([NOT_SENT, ON_ITS_WAY, BY_LINK]) }]);
    const table = await screen.findByRole('table', { name: 'Invitaciones' });
    const beto = within(table).getByRole('row', { name: /beto@x\.com/ });
    expect(beto).toHaveTextContent('No salió: reenviala o pasala a enlace.');
    expect(
      within(beto)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual([
      'Reenviar por correo la invitación de beto@x.com',
      'Pasar a enlace la invitación de beto@x.com',
      'Revocar la invitación de beto@x.com',
    ]);
    expect(within(table).getByRole('row', { name: /carla@x\.com/ })).toHaveTextContent(
      'Por correo, en camino. Si no sale en 24 horas, lo vas a ver acá.',
    );
    expect(within(table).getByRole('row', { name: /dani@x\.com/ })).not.toHaveTextContent(
      'Por correo',
    );
  });

  it('names the button that exists when the workshop no longer sends mail', async () => {
    signInAs();
    renderSection([{ status: 200, json: pageBody([NOT_SENT]) }]);
    const beto = await screen.findByRole('row', { name: /beto@x\.com/ });
    expect(beto).toHaveTextContent('No salió: generá un enlace con «Reenviar».');
    expect(beto).not.toHaveTextContent('pasala a enlace');
  });

  it.each([
    [
      'Reenviar por correo la invitación de beto@x.com',
      '¿Reenviar por correo la invitación de beto@x.com?',
      'El enlace anterior deja de valer, y le mandamos uno nuevo por correo. El nuevo vence en 7 días, o en 48 horas si la invitación es de admin.',
    ],
    [
      'Pasar a enlace la invitación de beto@x.com',
      '¿Pasar a enlace la invitación de beto@x.com?',
      'El enlace anterior deja de valer, y el nuevo no sale por correo: se ve una sola vez acá, para que lo copies. El nuevo vence en 7 días, o en 48 horas si la invitación es de admin.',
    ],
  ])('explains «%s» before doing it', async (action, title, body) => {
    const { user } = renderSection([{ status: 200, json: pageBody([NOT_SENT]) }]);
    await user.click(await screen.findByRole('button', { name: action }));
    expect(within(screen.getByRole('dialog', { name: title })).getByText(body)).toBeInTheDocument();
  });

  it('says that the invitation is gone when a resend by mail gets a 404', async () => {
    const { user } = renderSection([
      { status: 200, json: pageBody([NOT_SENT]) },
      { status: 404, json: { message: 'No encontramos lo que buscabas.', code: 'not_found' } },
      { status: 200, json: pageBody([]) },
    ]);
    await user.click(
      await screen.findByRole('button', {
        name: 'Reenviar por correo la invitación de beto@x.com',
      }),
    );
    await user.click(screen.getByRole('button', { name: 'Reenviar por correo' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Esa invitación ya no existe: puede que la hayan aceptado o revocado.',
    );
  });

  it('resends by mail, announces it and asks for the list again', async () => {
    const data = {
      id: 8,
      email: 'beto@x.com',
      role: 'student',
      delivery: 'email',
      expiresAt: EXPIRES_AT,
    };
    const { user, calls } = renderSection([
      { status: 200, json: pageBody([NOT_SENT]) },
      { status: 200, json: { data } },
      { status: 200, json: pageBody([NOT_SENT]) },
    ]);
    await user.click(
      await screen.findByRole('button', {
        name: 'Reenviar por correo la invitación de beto@x.com',
      }),
    );
    await user.click(screen.getByRole('button', { name: 'Reenviar por correo' }));
    expect(calls[1]).toMatchObject({
      path: '/api/admin/invitations/8/resend',
      body: { delivery: 'email' },
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent(
      'Reenviamos la invitación de beto@x.com. Le llega por correo.',
    );
    await vi.waitFor(() => expect(pathsOf(calls)[2]).toMatch(/^GET \/api\/admin\/invitations\?/));
  });

  it('turns an invitation into a link and shows the link once', async () => {
    const data = {
      id: 8,
      email: 'beto@x.com',
      role: 'student',
      delivery: 'link',
      expiresAt: EXPIRES_AT,
      url: 'http://localhost:8080/#invitacion=b',
    };
    const { user, calls } = renderSection([
      { status: 200, json: pageBody([NOT_SENT]) },
      { status: 200, json: { data } },
      { status: 200, json: pageBody([]) },
    ]);
    await user.click(
      await screen.findByRole('button', { name: 'Pasar a enlace la invitación de beto@x.com' }),
    );
    await user.click(screen.getByRole('button', { name: 'Pasar a enlace' }));
    expect(calls[1]?.body).toEqual({ delivery: 'link' });
    expect(screen.getByRole('textbox', { name: 'Enlace de beto@x.com' })).toHaveValue(data.url);
    const result = screen.getByRole('dialog', { name: 'Resultado' });
    expect(result).toHaveTextContent('Si perdés uno, generá otro con «Pasar a enlace»');
    expect(result).not.toHaveTextContent('«Reenviar»');
  });

  it('never says that a resend may have gone out when the workshop cannot send mail', async () => {
    const { user, calls } = renderSection([
      { status: 200, json: pageBody([NOT_SENT]) },
      MAIL_UNAVAILABLE,
    ]);
    await user.click(
      await screen.findByRole('button', {
        name: 'Reenviar por correo la invitación de beto@x.com',
      }),
    );
    await user.click(screen.getByRole('button', { name: 'Reenviar por correo' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('El taller no puede mandar correos por ahora.');
    expect(alert).toHaveTextContent('Usá un enlace para copiar.');
    expect(alert).not.toHaveTextContent('Puede que');
    expect(calls).toHaveLength(2);
  });

  it('says that a resend by mail may have gone out when its answer is lost', async () => {
    const { user } = renderSection([
      { status: 200, json: pageBody([NOT_SENT]) },
      { status: 500, json: { message: 'Error del servidor.', code: 'server_error' } },
      { status: 200, json: pageBody([ON_ITS_WAY]) },
    ]);
    await user.click(
      await screen.findByRole('button', {
        name: 'Reenviar por correo la invitación de beto@x.com',
      }),
    );
    await user.click(screen.getByRole('button', { name: 'Reenviar por correo' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Puede que se haya hecho igual');
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('keeps the confirmation waiting when the cap stops a resend by mail, and says nothing went out', async () => {
    const { user } = renderSection([
      { status: 200, json: pageBody([NOT_SENT]) },
      {
        status: 429,
        headers: { 'Retry-After': '3600' },
        json: {
          message: 'Demasiados intentos. Esperá un momento antes de volver a probar.',
          code: 'too_many_requests',
        },
      },
    ]);
    await user.click(
      await screen.findByRole('button', {
        name: 'Reenviar por correo la invitación de beto@x.com',
      }),
    );
    await user.click(screen.getByRole('button', { name: 'Reenviar por correo' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Podés volver a intentar en 1 hora.');
    expect(screen.getByRole('button', { name: 'Reenviar por correo' })).toBeDisabled();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });
});
