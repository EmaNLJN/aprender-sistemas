import { expect, test } from '../fixtures';
import { ADMIN, errorBody } from '../lib/api-contract';
import { OWN_ROW, adminError, invitation, linkFor, pageOf } from '../lib/admin-contract';
import { urls } from '../lib/urls';

const PASSWORD = 'una frase larga para el taller';
const CLASSROOM = Array.from({ length: 40 }, (_, index) => `alumno${index + 1}@x.com`);
const PENDING_ADMIN = invitation({ id: 7, email: 'root@x.com', role: 'admin' });
const FROM_CONSOLE = invitation({ id: 8, email: 'beto@x.com', invitedBy: null });
const EXPIRED = invitation({ id: 9, email: 'carla@x.com', expired: true });

interface InviteBody {
  emails: string[];
}

function created(email: string) {
  return { email, result: 'created', expiresAt: '2026-10-12T15:30:00.000Z', url: linkFor(email) };
}

test.use({ sessionAccount: ADMIN, permissions: ['clipboard-read', 'clipboard-write'] });

test.beforeEach(({ api }) => {
  api.on('GET /api/admin/users', () => ({ status: 200, json: pageOf([OWN_ROW]) }));
  api.on('GET /api/admin/invitations', () => ({
    status: 200,
    json: pageOf([PENDING_ADMIN, FROM_CONSOLE, EXPIRED]),
  }));
});

test.describe('inviting a group', () => {
  test('sends 40 emails in one request, shows 40 results and copies the links', async ({
    admin,
    api,
    shell,
    page,
  }) => {
    api.on('POST /api/admin/invitations', (call) => ({
      status: 200,
      json: { data: (call.body as InviteBody).emails.map(created) },
    }));
    await shell.goto(urls.view('recorrido'));
    await admin.open();
    await admin.invite(CLASSROOM);
    const result = admin.dialog('Resultado');
    await expect(result.getByRole('listitem')).toHaveCount(40);
    const [call] = api.callsTo('POST /api/admin/invitations');
    expect(api.callsTo('POST /api/admin/invitations')).toHaveLength(1);
    expect(call?.body).toEqual({ emails: CLASSROOM, role: 'student', delivery: 'link' });
    expect(call?.user).toBe(String(ADMIN.id));
    await expect(result.getByRole('listitem').first()).toContainText(
      'alumno1@x.com · Invitación creada. Vence el 12 de octubre de 2026 a las 12:30.',
    );
    await result.getByRole('button', { name: 'Copiar el enlace de alumno2@x.com' }).click();
    await expect(
      result.getByRole('listitem').filter({ hasText: 'alumno2@x.com' }).getByRole('status'),
    ).toHaveText('Copiado: alumno2@x.com.');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      linkFor('alumno2@x.com'),
    );
    await result.getByRole('button', { name: 'Copiar todos los enlaces' }).click();
    await expect(
      result.getByRole('status').filter({ hasText: 'Copiamos los 40 enlaces.' }),
    ).toBeVisible();
    const lines = (await page.evaluate(() => navigator.clipboard.readText())).split('\n');
    expect(lines).toHaveLength(40);
    expect(lines[0]).toBe(`alumno1@x.com\t${linkFor('alumno1@x.com')}`);
  });

  test('says what happened with each email', async ({ admin, api, shell }) => {
    api.on('POST /api/admin/invitations', () => ({
      status: 200,
      json: {
        data: [
          created('nueva@x.com'),
          { ...created('vencida@x.com'), result: 'renewed' },
          { email: 'ana@x.com', result: 'user_exists' },
          { email: 'vigente@x.com', result: 'invitation_pending' },
        ],
      },
    }));
    await shell.goto(urls.view('recorrido'));
    await admin.open();
    await admin.invite(['nueva@x.com', 'vencida@x.com', 'ana@x.com', 'vigente@x.com']);
    const items = admin.dialog('Resultado').getByRole('listitem');
    await expect(items.nth(1)).toContainText(
      'Tenía una invitación vencida: la renovamos. Vence el',
    );
    await expect(items.nth(2)).toHaveText('ana@x.com · Ya tiene una cuenta.');
    await expect(items.nth(3)).toHaveText(
      'vigente@x.com · Ya tiene una invitación vigente. Si perdió el enlace, generá otro con «Reenviar».',
    );
    await expect(items.nth(2).getByRole('textbox')).toHaveCount(0);
  });

  test('puts the message of a repeated email after the email sent in its position', async ({
    admin,
    api,
    pageIssues,
    shell,
  }) => {
    pageIssues.expectIssue(/status of 422/, 'the 422 of a repeated email');
    api.on('POST /api/admin/invitations', () => ({
      status: 422,
      json: errorBody('validation_failed', {
        'emails.0': ['Este email está repetido en el pedido.'],
        'emails.1': ['Este email está repetido en el pedido.'],
      }),
    }));
    await shell.goto(urls.view('recorrido'));
    await admin.open();
    await admin.invite(['Ana@X.com', 'ana@x.com']);
    const field = admin.inviteForm().getByLabel('Emails', { exact: true });
    await expect(admin.inviteForm()).toContainText(
      'Ana@X.com: Este email está repetido en el pedido.',
    );
    await expect(admin.inviteForm()).toContainText(
      'ana@x.com: Este email está repetido en el pedido.',
    );
    await expect(field).toHaveAttribute('aria-invalid', 'true');
    await expect(field).toBeFocused();
  });

  test('asks for the password for an admin batch and sends it again exactly once', async ({
    admin,
    api,
    pageIssues,
    shell,
  }) => {
    pageIssues.expectIssue(/status of 423/, 'the 423 of an admin batch');
    api.reply('POST /api/admin/invitations', {
      status: 423,
      json: adminError('password_confirmation_required'),
    });
    api.on('POST /api/admin/invitations', () => ({
      status: 200,
      json: { data: [created('root2@x.com')] },
    }));
    api.on('POST /api/auth/confirm-password', () => ({ status: 201, json: {} }));
    await shell.goto(urls.view('recorrido'));
    await admin.open();
    await admin.invite(['root2@x.com'], 'Admin');
    await admin.confirmPassword(PASSWORD);
    await expect(admin.dialog('Resultado')).toBeVisible();
    const batches = api.callsTo('POST /api/admin/invitations');
    expect(batches.map((call) => call.body)).toEqual([
      { emails: ['root2@x.com'], role: 'admin', delivery: 'link' },
      { emails: ['root2@x.com'], role: 'admin', delivery: 'link' },
    ]);
  });

  test('asks before closing while the links are on screen and gives the focus back', async ({
    admin,
    api,
    shell,
    page,
  }) => {
    api.on('POST /api/admin/invitations', () => ({
      status: 200,
      json: { data: [created('beto2@x.com')] },
    }));
    await shell.goto(urls.view('recorrido'));
    await admin.open();
    await admin.invite(['beto2@x.com']);
    const result = admin.dialog('Resultado');
    await expect(result.getByRole('heading', { name: 'Resultado' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(result).toContainText('¿Cerrar? Los enlaces no se vuelven a mostrar.');
    await result.getByRole('button', { name: 'Volver' }).click();
    await result.getByRole('button', { name: 'Listo' }).click();
    await result.getByRole('button', { name: 'Cerrar igual' }).click();
    await expect(result).toBeHidden();
    await expect(
      admin.inviteForm().getByRole('button', { name: 'Crear las invitaciones' }),
    ).toBeFocused();
  });

  test('keeps the emails and shows the common message when the network fails', async ({
    admin,
    pageIssues,
    shell,
    page,
  }) => {
    pageIssues.expectIssue(/net::ERR_FAILED/, 'the aborted request of the batch');
    await shell.goto(urls.view('recorrido'));
    await admin.open();
    await page.route('**/api/admin/invitations', (route) =>
      route.request().method() === 'POST' ? route.abort() : route.fallback(),
    );
    await admin.invite(['beto2@x.com']);
    const alert = admin.inviteForm().getByRole('alert');
    await expect(alert).toContainText(
      'No pudimos conectar con el taller. Revisá tu conexión y probá de nuevo.',
    );
    await expect(alert).toContainText(
      'Puede que las invitaciones se hayan creado igual: mirá la lista antes de volver a mandarlas.',
    );
    await expect(admin.inviteForm().getByLabel('Emails', { exact: true })).toHaveValue(
      'beto2@x.com',
    );
    await expect(
      admin.inviteForm().getByRole('button', { name: 'Crear las invitaciones' }),
    ).toBeEnabled();
  });
});

test.describe('the list of invitations', () => {
  test('shows the pending admin invitation in text, the expired one and the one from the console', async ({
    admin,
    shell,
  }) => {
    await shell.goto(urls.view('recorrido'));
    await admin.open();
    await admin.openSection('Invitaciones');
    const table = admin.table('Invitaciones');
    await expect(table.getByRole('row').nth(1)).toContainText('root@x.com');
    await expect(admin.row(/root@x\.com/)).toContainText('Admin pendiente');
    await expect(admin.row(/beto@x\.com/)).toContainText('Consola o cuenta borrada');
    await expect(admin.row(/carla@x\.com/)).toContainText('Vencida');
  });

  test('resends by link, shows the new link and asks for the list again', async ({
    admin,
    api,
    shell,
  }) => {
    api.on('POST /api/admin/invitations/8/resend', () => ({
      status: 200,
      json: {
        data: {
          id: 8,
          email: 'beto@x.com',
          role: 'student',
          delivery: 'link',
          expiresAt: '2026-10-12T15:30:00.000Z',
          url: linkFor('beto-nuevo'),
        },
      },
    }));
    await shell.goto(urls.view('recorrido'));
    await admin.open();
    await admin.openSection('Invitaciones');
    await admin.button('Reenviar la invitación de beto@x.com').click();
    await admin
      .dialog('¿Generar un enlace nuevo para beto@x.com?')
      .getByRole('button', { name: 'Generar el enlace' })
      .click();
    const result = admin.dialog('Resultado');
    await expect(result.getByRole('textbox', { name: 'Enlace de beto@x.com' })).toHaveValue(
      linkFor('beto-nuevo'),
    );
    expect(api.callsTo('POST /api/admin/invitations/8/resend')[0]?.body).toEqual({
      delivery: 'link',
    });
    await expect.poll(() => api.callsTo('GET /api/admin/invitations').length).toBe(2);
  });

  test('revokes, drops the row and puts the focus on the title of the table', async ({
    admin,
    api,
    shell,
  }) => {
    api.on('DELETE /api/admin/invitations/8', () => {
      api.on('GET /api/admin/invitations', () => ({
        status: 200,
        json: pageOf([PENDING_ADMIN, EXPIRED]),
      }));
      return { status: 204 };
    });
    await shell.goto(urls.view('recorrido'));
    await admin.open();
    await admin.openSection('Invitaciones');
    await admin.button('Revocar la invitación de beto@x.com').click();
    await admin
      .dialog('¿Revocar la invitación de beto@x.com?')
      .getByRole('button', { name: 'Revocar', exact: true })
      .click();
    await expect(
      admin.region.getByRole('heading', { name: 'Invitaciones', exact: true }),
    ).toBeFocused();
    await expect(admin.notice('Revocamos la invitación de beto@x.com.')).toBeVisible();
    await expect(admin.row(/carla@x\.com/)).toBeVisible();
    await expect(admin.row(/beto@x\.com/)).toHaveCount(0);
    expect(api.callsTo('DELETE /api/admin/invitations/8')[0]?.user).toBe(String(ADMIN.id));
  });

  test('says that an invitation is gone on a 404 and asks for the list again', async ({
    admin,
    api,
    pageIssues,
    shell,
  }) => {
    pageIssues.expectIssue(/status of 404/, 'the 404 of an invitation accepted meanwhile');
    api.on('DELETE /api/admin/invitations/8', () => ({
      status: 404,
      json: adminError('not_found'),
    }));
    await shell.goto(urls.view('recorrido'));
    await admin.open();
    await admin.openSection('Invitaciones');
    await admin.button('Revocar la invitación de beto@x.com').click();
    const dialog = admin.dialog('¿Revocar la invitación de beto@x.com?');
    await dialog.getByRole('button', { name: 'Revocar', exact: true }).click();
    await expect(dialog.getByRole('alert')).toHaveText(
      'Esa invitación ya no existe: puede que la hayan aceptado o revocado.',
    );
    await expect.poll(() => api.callsTo('GET /api/admin/invitations').length).toBe(2);
  });
});
