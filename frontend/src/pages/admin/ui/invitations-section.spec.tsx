import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { accessRequests } from '../../../features/sign-in';
import type { FetchLike } from '../../../shared/api/http';
import { reloadDocument } from '../../../shared/lib/reload-document';
import type { FakeReply } from '../../../shared/api/http/fake-fetch';
import { adminInvitationBodyFactory, pageBody } from '../model/admin.factory';
import InvitationsSection from './InvitationsSection';
import { OLGA, pathsOf, renderAdmin, renderWithFetch, signInAs, stubDialogs } from './render-admin';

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

function renderGated(replies: readonly FakeReply[]) {
  const calls: string[] = [];
  const bodies: unknown[] = [];
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const queue = [...replies];
  const answer = (status: number, json: unknown) =>
    new Response(JSON.stringify(json ?? {}), { status });
  const isRead = (method: string | undefined) => method === undefined || method === 'GET';
  const fetch: FetchLike = async (path, init) => {
    calls.push(`${init.method ?? 'GET'} ${path}`);
    if (isRead(init.method)) return answer(200, pageBody([FROM_CONSOLE]));
    if (path === '/api/admin/invitations') {
      bodies.push(JSON.parse(String(init.body)));
      if (bodies.length === 1) await gate;
    }
    const reply = queue.shift();
    return answer(reply?.status ?? 500, reply?.json);
  };
  const user = renderWithFetch(<InvitationsSection ownId={OLGA.id} />, fetch);
  return { user, calls, bodies, release: () => release() };
}

async function sendOneBatch(user: ReturnType<typeof renderGated>['user']) {
  await user.type(emailsField(), 'beto@x.com');
  await user.click(submitButton());
  return screen.findByRole('dialog', { name: 'Crear las invitaciones' });
}

vi.mock('../../../shared/lib/reload-document', () => ({ reloadDocument: vi.fn() }));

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

describe('the batch on its way', () => {
  const RESULTS = { status: 200, json: { data: [CREATED] } };

  it('waits in a modal that cannot be closed and shows the links in that same dialog', async () => {
    const { user, release } = renderGated([RESULTS]);
    const dialog = await sendOneBatch(user);
    expect(dialog).toHaveTextContent('Creando…');
    expect(within(dialog).queryByRole('button')).toBeNull();
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    expect(dialog).toBeInTheDocument();
    release();
    await waitFor(() => expect(dialog).toHaveAccessibleName('Resultado'));
    expect(screen.getByRole('textbox', { name: 'Enlace de beto@x.com' })).toHaveValue(CREATED.url);
  });

  it.each(['Revocar', 'Reenviar'])(
    'is not replaced by «%s» on a row, so its links are not lost',
    async (action) => {
      const { user, release, calls } = renderGated([RESULTS]);
      const row = await screen.findByRole('button', {
        name: `${action} la invitación de beto@x.com`,
      });
      const dialog = await sendOneBatch(user);
      await user.click(row);
      expect(screen.getAllByRole('dialog')).toEqual([dialog]);
      expect(dialog).toHaveAccessibleName('Crear las invitaciones');
      release();
      await waitFor(() => expect(dialog).toHaveAccessibleName('Resultado'));
      expect(calls.filter((call) => call.includes('/invitations/8'))).toEqual([]);
    },
  );

  it('repeats the same batch after the password, and nothing else', async () => {
    const { user, release, calls, bodies } = renderGated([
      { status: 423, json: LOCKED },
      { status: 201, json: {} },
      RESULTS,
    ]);
    const resend = await screen.findByRole('button', {
      name: 'Reenviar la invitación de beto@x.com',
    });
    const dialog = await sendOneBatch(user);
    await user.click(resend);
    release();
    await user.type(await screen.findByLabelText('Tu contraseña'), 'una frase larga');
    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    await waitFor(() => expect(dialog).toHaveAccessibleName('Resultado'));
    expect(bodies).toHaveLength(2);
    expect(bodies[1]).toEqual(bodies[0]);
    expect(calls.filter((call) => call.includes('resend'))).toEqual([]);
  });

  it('closes the dialog to show in the form what has to be corrected', async () => {
    const { user } = renderSection([
      { status: 200, json: pageBody([]) },
      invalid({ 'emails.0': ['Este email no es válido.'] }),
    ]);
    await user.type(emailsField(), 'ana@x');
    await user.click(submitButton());
    expect(await screen.findByText('ana@x: Este email no es válido.')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(emailsField()).toHaveFocus());
    expect(emailsField()).toHaveValue('ana@x');
  });

  it('says nothing changed on a 401 and gives the focus back after signing in again', async () => {
    const { user } = renderSection([
      { status: 200, json: pageBody([]) },
      { status: 401, json: { message: 'Tenés que ingresar.', code: 'unauthenticated' } },
    ]);
    await user.type(emailsField(), 'ana@x.com');
    await user.click(submitButton());
    await waitFor(() => expect(accessRequests.current()).not.toBeNull());
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent('No se hizo ningún cambio.');
    submitButton().blur();
    accessRequests.finish(OLGA);
    await waitFor(() => expect(submitButton()).toHaveFocus());
    expect(emailsField()).toHaveValue('ana@x.com');
  });
});

describe('an old notice', () => {
  const REVOKED = 'Revocamos la invitación de beto@x.com.';

  async function revokeFirst(user: ReturnType<typeof renderSection>['user']) {
    await user.click(
      await screen.findByRole('button', { name: 'Revocar la invitación de beto@x.com' }),
    );
    await user.click(screen.getByRole('button', { name: 'Revocar' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(REVOKED));
  }

  const REPLIES = [
    { status: 200, json: pageBody([FROM_CONSOLE]) },
    { status: 204 },
    { status: 200, json: pageBody([PENDING_ADMIN]) },
  ];

  it('is cleared when a batch goes out', async () => {
    const { user } = renderSection([...REPLIES, { status: 200, json: { data: [CREATED] } }]);
    await revokeFirst(user);
    await user.type(emailsField(), 'beto@x.com');
    await user.click(submitButton());
    await screen.findByRole('dialog', { name: /Resultado|Crear las invitaciones/ });
    expect(screen.queryByText(REVOKED)).toBeNull();
  });

  it('is cleared when another action opens its dialog', async () => {
    const { user } = renderSection(REPLIES);
    await revokeFirst(user);
    await user.click(
      await screen.findByRole('button', { name: 'Revocar la invitación de root@x.com' }),
    );
    expect(screen.queryByText(REVOKED)).toBeNull();
  });
});

describe('a failure that asks to reload', () => {
  it.each([
    [403, 'forbidden', 'No tenés permiso para hacer esto.'],
    [409, 'account_mismatch', 'La sesión cambió de cuenta: recargá la página.'],
  ])(
    'offers «Recargar» instead of sending again after a %i on the batch',
    async (status, code, message) => {
      const { user } = renderSection([
        { status: 200, json: pageBody([]) },
        { status, json: { message, code } },
      ]);
      await user.type(emailsField(), 'ana@x.com');
      await user.click(submitButton());
      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent(message);
      expect(screen.queryByRole('button', { name: 'Crear las invitaciones' })).toBeNull();
      await user.click(within(alert).getByRole('button', { name: 'Recargar' }));
      expect(reloadDocument).toHaveBeenCalled();
    },
  );
});

describe('a batch whose answer was lost', () => {
  const MAYBE =
    'Puede que las invitaciones se hayan creado igual: mirá la lista antes de volver a mandarlas.';
  const reads = (calls: ReturnType<typeof renderSection>['calls']) =>
    calls.filter((call) => call.method === 'GET');

  it.each([
    ['a network error', 'network-error' as const],
    ['a 504', { status: 504, text: 'Gateway Timeout' }],
    ['a 500', { status: 500, json: { message: 'Algo falló.', code: 'server_error' } }],
    ['an unreadable answer', { status: 200, text: 'not json' }],
  ])('says they may exist and asks for the list again after %s', async (_, reply) => {
    const { user, calls } = renderSection([
      { status: 200, json: pageBody([]) },
      reply,
      { status: 200, json: pageBody([FROM_CONSOLE]) },
    ]);
    await user.type(emailsField(), 'ana@x.com');
    await user.click(submitButton());
    expect(await screen.findByRole('alert')).toHaveTextContent(MAYBE);
    await waitFor(() => expect(reads(calls)).toHaveLength(2));
    expect(emailsField()).toHaveValue('ana@x.com');
  });

  it('says nothing of the kind when the server refused the batch', async () => {
    const { user, calls } = renderSection([
      { status: 200, json: pageBody([]) },
      invalid({ 'emails.0': ['Este email no es válido.'] }),
    ]);
    await user.type(emailsField(), 'ana@x');
    await user.click(submitButton());
    await screen.findByText('ana@x: Este email no es válido.');
    expect(screen.queryByText(MAYBE)).toBeNull();
    expect(reads(calls)).toHaveLength(1);
  });
});

describe('what the confirmations and the form say', () => {
  it.each([
    [
      'Reenviar la invitación de beto@x.com',
      '¿Generar un enlace nuevo para beto@x.com?',
      'El enlace anterior deja de valer. El nuevo vence en 7 días, o en 48 horas si la invitación es de admin.',
      'Generar el enlace',
      'Generando…',
    ],
    [
      'Revocar la invitación de beto@x.com',
      '¿Revocar la invitación de beto@x.com?',
      'El enlace deja de valer, y nadie puede crear la cuenta con él.',
      'Revocar',
      'Revocando…',
    ],
  ])('explains «%s» before doing it', async (action, title, body, confirm, pending) => {
    const fetch: FetchLike = (_, init) =>
      init.method === 'GET' || init.method === undefined
        ? Promise.resolve(new Response(JSON.stringify(pageBody([FROM_CONSOLE]))))
        : new Promise(() => {});
    const user = renderWithFetch(<InvitationsSection ownId={OLGA.id} />, fetch);
    await user.click(await screen.findByRole('button', { name: action }));
    const dialog = screen.getByRole('dialog', { name: title });
    expect(within(dialog).getByText(body)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: confirm }));
    await waitFor(() =>
      expect(within(dialog).getByRole('button', { name: pending })).toBeDisabled(),
    );
    expect(within(dialog).getByRole('button', { name: 'Cancelar' })).toBeDisabled();
  });

  it('says how long each kind of invitation lasts', () => {
    renderSection([{ status: 200, json: pageBody([]) }]);
    expect(inviteForm().getByLabelText('Rol')).toHaveAccessibleDescription(
      'Una invitación de admin vence a las 48 horas; la de un alumno, a los 7 días.',
    );
  });
});

describe('the rows of the table', () => {
  const cellsOf = (email: RegExp) =>
    within(screen.getByRole('row', { name: email }))
      .getAllByRole('cell')
      .map((cell) => cell.textContent);
  const rowsOf = [
    adminInvitationBodyFactory.build({
      id: 7,
      email: 'root@x.com',
      role: 'admin',
      expiresAt: '2026-10-12T12:00:00.000Z',
      createdAt: '2026-10-05T12:00:00.000Z',
      invitedBy: { name: 'Olga Ruiz' },
    }),
    adminInvitationBodyFactory.build({ id: 8, email: 'beto@x.com', role: 'student' }),
    adminInvitationBodyFactory.build({
      id: 9,
      email: 'carla@x.com',
      role: 'admin',
      expired: true,
    }),
  ];

  it('shows when each one expires, who created it and when, and marks only a pending admin', async () => {
    renderSection([{ status: 200, json: pageBody(rowsOf) }]);
    await screen.findByRole('table', { name: 'Invitaciones' });
    expect(screen.getByRole('columnheader', { name: 'Vence' })).toBeInTheDocument();
    expect(cellsOf(/root@x\.com/).slice(0, 3)).toEqual([
      'AdminAdmin pendiente',
      expect.stringMatching(/^12 de octubre de 2026 a las /),
      expect.stringMatching(/^Olga Ruiz · 5 de octubre de 2026 a las /),
    ]);
    expect(cellsOf(/beto@x\.com/)[0]).toBe('Alumno');
    expect(cellsOf(/carla@x\.com/).slice(0, 2)).toEqual(['Admin', 'Vencida']);
  });

  it('is marked busy while the list is asked again', async () => {
    let reads = 0;
    const fetch: FetchLike = () => {
      reads += 1;
      return reads === 1
        ? Promise.resolve(new Response(JSON.stringify(pageBody(rowsOf))))
        : new Promise(() => {});
    };
    const user = renderWithFetch(<InvitationsSection ownId={OLGA.id} />, fetch);
    const region = await screen.findByRole('region', { name: 'Invitaciones' });
    expect(region).toHaveAttribute('aria-busy', 'false');
    await user.selectOptions(screen.getByLabelText('Estado'), 'expired');
    await waitFor(() => expect(region).toHaveAttribute('aria-busy', 'true'));
  });
});

describe('the filters of the invitations', () => {
  it.each([
    ['Rol', 'admin', 'role=admin'],
    ['Estado', 'expired', 'state=expired'],
  ])('go back to the first page when «%s» changes', async (label, value, query) => {
    const { user, calls } = renderSection([{ status: 200, json: pageBody([FROM_CONSOLE], 1, 2) }]);
    await user.click(await screen.findByRole('button', { name: 'Siguiente' }));
    await waitFor(() => expect(calls.at(-1)?.path).toContain('page=2'));
    const filters = screen.getAllByLabelText(label);
    await user.selectOptions(filters[filters.length - 1] as HTMLElement, value);
    await waitFor(() =>
      expect(calls.at(-1)?.path).toBe(`/api/admin/invitations?page=1&perPage=25&${query}`),
    );
  });

  it('are cleared from the empty list', async () => {
    const { user, calls } = renderSection([{ status: 200, json: pageBody([]) }]);
    await user.selectOptions(screen.getByLabelText('Estado'), 'expired');
    await user.click(await screen.findByRole('button', { name: 'Limpiar los filtros' }));
    await waitFor(() =>
      expect(calls.at(-1)?.path).toBe('/api/admin/invitations?page=1&perPage=25'),
    );
  });
});

describe('where the focus goes after a batch', () => {
  it('returns to «Crear las invitaciones» after the links', async () => {
    const { user } = renderSection([
      { status: 200, json: pageBody([]) },
      { status: 200, json: { data: [{ email: 'ana@x.com', result: 'user_exists' }] } },
      { status: 200, json: pageBody([]) },
    ]);
    await user.type(emailsField(), 'ana@x.com');
    await user.click(submitButton());
    await user.click(await screen.findByRole('button', { name: 'Listo' }));
    await waitFor(() => expect(submitButton()).toHaveFocus());
  });

  it('goes to the message when the error is not of the emails', async () => {
    const { user } = renderSection([
      { status: 200, json: pageBody([]) },
      invalid({ role: ['El rol tiene que ser admin o student.'] }),
    ]);
    await user.type(emailsField(), 'ana@x.com');
    await user.click(submitButton());
    const alert = await screen.findByRole('alert');
    await waitFor(() => expect(alert).toHaveFocus());
  });
});
