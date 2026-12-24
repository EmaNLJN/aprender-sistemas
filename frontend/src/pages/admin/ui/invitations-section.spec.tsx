import { screen, waitFor, within } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { adminInvitationBodyFactory, pageBody } from '../model/admin.factory';
import InvitationsSection from './InvitationsSection';
import { OLGA, pathsOf, renderAdmin, signInAs, stubDialogs } from './render-admin';

const PENDING_ADMIN = adminInvitationBodyFactory.build({
  id: 7,
  email: 'root@x.com',
  role: 'admin',
});
const FROM_CONSOLE = adminInvitationBodyFactory.build({
  id: 8,
  email: 'beto@x.com',
  invitedBy: null,
});
const EXPIRED = adminInvitationBodyFactory.build({ id: 9, email: 'carla@x.com', expired: true });
const LOCKED = {
  message: 'Confirmá tu contraseña para continuar.',
  code: 'password_confirmation_required',
};
const CREATED = {
  email: 'beto@x.com',
  result: 'created',
  expiresAt: '2026-10-12T12:00:00.000Z',
  url: 'http://localhost:8080/#invitacion=b',
};
const REPEATED = 'Este email está repetido en el pedido.';

function invalid(errors: Record<string, string[]>) {
  return {
    status: 422,
    json: { message: 'Hay datos que corregir.', code: 'validation_failed', errors },
  };
}

function inviteForm() {
  return within(screen.getByRole('form', { name: 'Invitar' }));
}

function emailsField() {
  return screen.getByLabelText('Emails');
}

function submitButton() {
  return screen.getByRole('button', { name: 'Crear las invitaciones' });
}

function renderSection(replies: Parameters<typeof renderAdmin>[1]) {
  return renderAdmin(<InvitationsSection ownId={OLGA.id} />, replies);
}

beforeAll(stubDialogs);
beforeEach(() => signInAs());

describe('the list of invitations', () => {
  it('marks a pending admin invitation in text, an expired one and one from the console', async () => {
    renderSection([{ status: 200, json: pageBody([PENDING_ADMIN, FROM_CONSOLE, EXPIRED]) }]);
    const table = await screen.findByRole('table', { name: 'Invitaciones' });
    expect(within(table).getByRole('row', { name: /root@x\.com/ })).toHaveTextContent(
      'Admin pendiente',
    );
    expect(within(table).getByRole('row', { name: /beto@x\.com/ })).toHaveTextContent(
      'Consola o cuenta borrada',
    );
    expect(within(table).getByRole('row', { name: /carla@x\.com/ })).toHaveTextContent('Vencida');
  });

  it('asks for the first page with the chosen filters', async () => {
    const { user, calls } = renderSection([{ status: 200, json: pageBody([FROM_CONSOLE], 1, 2) }]);
    await user.click(await screen.findByRole('button', { name: 'Siguiente' }));
    await user.selectOptions(screen.getByLabelText('Estado'), 'expired');
    await vi.waitFor(() =>
      expect(calls.at(-1)?.path).toBe('/api/admin/invitations?page=1&perPage=25&state=expired'),
    );
  });

  it('revokes after the confirmation, drops the row and puts the focus on the title of the table', async () => {
    const { user, calls } = renderSection([
      { status: 200, json: pageBody([FROM_CONSOLE]) },
      { status: 204 },
      { status: 200, json: pageBody([]) },
    ]);
    await user.click(
      await screen.findByRole('button', { name: 'Revocar la invitación de beto@x.com' }),
    );
    await user.click(screen.getByRole('button', { name: 'Revocar' }));
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Invitaciones' })).toHaveFocus(),
    );
    expect(calls[1]).toMatchObject({ method: 'DELETE', path: '/api/admin/invitations/8' });
    expect(screen.queryByRole('row', { name: /beto@x\.com/ })).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent('Revocamos la invitación de beto@x.com.');
    await vi.waitFor(() => expect(calls).toHaveLength(3));
  });

  it('says that an invitation is gone and asks for the list again on a 404', async () => {
    const { user, calls } = renderSection([
      { status: 200, json: pageBody([FROM_CONSOLE]) },
      { status: 404, json: { message: 'No existe lo que pedís.', code: 'not_found' } },
      { status: 200, json: pageBody([]) },
    ]);
    await user.click(
      await screen.findByRole('button', { name: 'Reenviar la invitación de beto@x.com' }),
    );
    await user.click(screen.getByRole('button', { name: 'Generar el enlace' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Esa invitación ya no existe: puede que la hayan aceptado o revocado.',
      ),
    );
    await vi.waitFor(() => expect(pathsOf(calls)[2]).toMatch(/^GET \/api\/admin\/invitations\?/));
  });

  it('shows the new link once after resending and asks for the list again', async () => {
    const data = {
      id: 8,
      email: 'beto@x.com',
      role: 'student',
      delivery: 'link',
      expiresAt: CREATED.expiresAt,
      url: CREATED.url,
    };
    const { user, calls } = renderSection([
      { status: 200, json: pageBody([FROM_CONSOLE]) },
      { status: 200, json: { data } },
      { status: 200, json: pageBody([FROM_CONSOLE]) },
    ]);
    await user.click(
      await screen.findByRole('button', { name: 'Reenviar la invitación de beto@x.com' }),
    );
    await user.click(screen.getByRole('button', { name: 'Generar el enlace' }));
    const result = await screen.findByRole('dialog', { name: 'Resultado' });
    expect(result).toHaveTextContent('Enlace nuevo. Vence el');
    expect(screen.getByRole('textbox', { name: 'Enlace de beto@x.com' })).toHaveValue(CREATED.url);
    expect(calls[1]).toMatchObject({
      path: '/api/admin/invitations/8/resend',
      body: { delivery: 'link' },
    });
    await vi.waitFor(() => expect(calls).toHaveLength(3));
  });
});

describe('inviting', () => {
  it('says that there is no mail yet and how to recover an account, and offers no mail delivery', async () => {
    renderSection([{ status: 200, json: pageBody([]) }]);
    expect(
      screen.getByText(
        'El taller todavía no manda correos: copiá cada enlace y entregáselo a su persona.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Para recuperar el acceso de alguien, generá el enlace con la consola del taller (taller:password-reset-link).',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText('Por correo')).toBeNull();
  });

  it('sends nothing without emails or with more than a hundred', async () => {
    const { user, calls } = renderSection([{ status: 200, json: pageBody([]) }]);
    await user.click(submitButton());
    expect(await screen.findByText('Indicá al menos un email para invitar.')).toBeInTheDocument();
    await user.click(emailsField());
    await user.paste(Array.from({ length: 101 }, (_, index) => `u${index}@x.com`).join('\n'));
    await user.click(submitButton());
    expect(
      await screen.findByText('Se pueden invitar hasta 100 emails por pedido.'),
    ).toBeInTheDocument();
    expect(calls.filter((call) => call.method === 'POST')).toHaveLength(0);
  });

  it('puts the message of a repeated email after the email sent in its position', async () => {
    const { user } = renderSection([
      { status: 200, json: pageBody([]) },
      invalid({ 'emails.1': [REPEATED] }),
    ]);
    await user.type(emailsField(), 'Ana@X.com{Enter}ana@x.com');
    await user.click(submitButton());
    expect(await screen.findByText(`ana@x.com: ${REPEATED}`)).toBeInTheDocument();
    expect(emailsField()).toHaveAttribute('aria-invalid', 'true');
    await waitFor(() => expect(emailsField()).toHaveFocus());
  });

  it('shows one line when the server flags both copies of the same email', async () => {
    const { user } = renderSection([
      { status: 200, json: pageBody([]) },
      invalid({ 'emails.0': [REPEATED], 'emails.1': [REPEATED] }),
    ]);
    await user.type(emailsField(), 'ana@x.com, ana@x.com');
    await user.click(submitButton());
    expect(await screen.findByText(`ana@x.com: ${REPEATED}`)).toBeInTheDocument();
  });

  it('shows the errors of the role and the delivery apart from the emails', async () => {
    const { user } = renderSection([
      { status: 200, json: pageBody([]) },
      invalid({ role: ['El rol tiene que ser admin o student.'] }),
    ]);
    await user.type(emailsField(), 'ana@x.com');
    await user.click(submitButton());
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'El rol tiene que ser admin o student.',
    );
    expect(emailsField()).not.toHaveAttribute('aria-invalid');
  });

  it('sends the emails in order with the role and shows one result per email', async () => {
    const { user, calls } = renderSection([
      { status: 200, json: pageBody([]) },
      { status: 200, json: { data: [{ email: 'ana@x.com', result: 'user_exists' }, CREATED] } },
      { status: 200, json: pageBody([]) },
    ]);
    await user.type(emailsField(), ' ana@x.com, beto@x.com ');
    await user.selectOptions(inviteForm().getByLabelText('Rol'), 'admin');
    await user.click(submitButton());
    const result = await screen.findByRole('dialog', { name: 'Resultado' });
    expect(calls[1]).toMatchObject({
      method: 'POST',
      path: '/api/admin/invitations',
      body: { emails: ['ana@x.com', 'beto@x.com'], role: 'admin', delivery: 'link' },
    });
    expect(result).toHaveTextContent('ana@x.com · Ya tiene una cuenta.');
    expect(result).toHaveTextContent('beto@x.com · Invitación creada. Vence el');
    expect(result).toHaveTextContent('Copiá los enlaces ahora: no se vuelven a mostrar.');
    await vi.waitFor(() => expect(calls).toHaveLength(3));
  });

  it('asks for the password on a 423 and sends the batch again exactly once', async () => {
    const { user, calls } = renderSection([
      { status: 200, json: pageBody([]) },
      { status: 423, json: LOCKED },
      { status: 201, json: {} },
      { status: 200, json: { data: [CREATED] } },
      { status: 200, json: pageBody([]) },
    ]);
    await user.type(emailsField(), 'beto@x.com');
    await user.selectOptions(inviteForm().getByLabelText('Rol'), 'admin');
    await user.click(submitButton());
    await user.type(
      await screen.findByLabelText('Tu contraseña'),
      'una frase larga para el taller',
    );
    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(await screen.findByRole('dialog', { name: 'Resultado' })).toBeInTheDocument();
    const sent = calls.filter(
      (call) => call.method === 'POST' && call.path === '/api/admin/invitations',
    );
    expect(sent).toHaveLength(2);
    expect(sent[1]?.body).toEqual(sent[0]?.body);
    expect(emailsField()).toHaveValue('');
    expect(inviteForm().getByLabelText('Rol')).toHaveValue('student');
  });

  it('starts the next batch empty and for students, once the links are created', async () => {
    const { user } = renderSection([
      { status: 200, json: pageBody([]) },
      { status: 200, json: { data: [CREATED] } },
      { status: 200, json: pageBody([]) },
    ]);
    await user.type(emailsField(), 'beto@x.com');
    await user.selectOptions(inviteForm().getByLabelText('Rol'), 'admin');
    await user.click(submitButton());
    await screen.findByRole('dialog', { name: 'Resultado' });
    expect(emailsField()).toHaveValue('');
    expect(inviteForm().getByLabelText('Rol')).toHaveValue('student');
  });

  it('sends nothing more and keeps the emails when the password is not given', async () => {
    const { user, calls } = renderSection([
      { status: 200, json: pageBody([]) },
      { status: 423, json: LOCKED },
    ]);
    await user.type(emailsField(), 'beto@x.com');
    await user.selectOptions(inviteForm().getByLabelText('Rol'), 'admin');
    await user.click(submitButton());
    await screen.findByLabelText('Tu contraseña');
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    await waitFor(() => expect(submitButton()).toHaveFocus());
    expect(screen.getByRole('status')).toHaveTextContent('No se hizo ningún cambio.');
    expect(emailsField()).toHaveValue('beto@x.com');
    expect(calls.filter((call) => call.method === 'POST')).toHaveLength(1);
  });

  it('keeps every written email and shows the common message when the network fails', async () => {
    const written = Array.from({ length: 40 }, (_, index) => `u${index}@x.com`).join('\n');
    const { user } = renderSection([{ status: 200, json: pageBody([]) }, 'network-error']);
    await user.click(emailsField());
    await user.paste(written);
    await user.click(submitButton());
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos conectar con el taller. Revisá tu conexión y probá de nuevo.',
    );
    expect(emailsField()).toHaveValue(written);
    expect(submitButton()).toBeEnabled();
  });

  it('does not let the batch go again before the time of a limit passes', async () => {
    const { user } = renderSection([
      { status: 200, json: pageBody([]) },
      {
        status: 429,
        headers: { 'Retry-After': '60' },
        json: { message: 'Demasiados intentos.', code: 'too_many_requests' },
      },
    ]);
    await user.type(emailsField(), 'beto@x.com');
    await user.click(submitButton());
    expect(await screen.findByRole('alert')).toHaveTextContent('Podés volver a intentar en');
    expect(submitButton()).toBeDisabled();
    expect(emailsField()).toHaveValue('beto@x.com');
  });
});
