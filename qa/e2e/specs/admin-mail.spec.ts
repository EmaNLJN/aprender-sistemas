import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../fixtures';
import { ADMIN } from '../lib/api-contract';
import {
  ANA_ROW,
  BETO_ROW,
  OWN_ROW,
  WITH_MAIL,
  adminError,
  adminUser,
  invitation,
  linkFor,
  pageOf,
} from '../lib/admin-contract';
import { urls } from '../lib/urls';

const PASSWORD = 'una frase larga para el taller';
const EXPIRES_AT = '2026-10-12T15:30:00.000Z';
const DANI_ROW = adminUser({ id: 15, name: 'Dani Paz', email: 'dani@x.com', status: 'disabled' });
const NOT_SENT = invitation({
  id: 8,
  email: 'beto@x.com',
  delivery: 'email',
  sendFailedAt: '2026-10-06T15:30:00.000Z',
});
const SENT = invitation({
  id: 9,
  email: 'carla@x.com',
  delivery: 'email',
  sentAt: '2026-10-05T15:30:00.000Z',
});
const ON_ITS_WAY = invitation({ id: 10, email: 'eva@x.com', delivery: 'email' });
const LONG_EMAIL = 'maria.de.los.angeles.fernandez.etcheverry@universidad.example';
const RESET_ANA = 'Mandarle un enlace para elegir contraseña a Ana Pérez';
const TOO_MANY = adminError('too_many_requests');

interface ResendBody {
  delivery: 'link' | 'email';
}

async function tabTo(page: Page, target: Locator): Promise<void> {
  for (let presses = 0; presses < 80; presses += 1) {
    if (await target.evaluate((element) => element === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
}

test.use({ sessionAccount: ADMIN });

test.beforeEach(({ api }) => {
  api.on('GET /api/admin/users', () => ({
    status: 200,
    json: pageOf([OWN_ROW, ANA_ROW, BETO_ROW, DANI_ROW]),
  }));
  api.on('GET /api/admin/invitations', () => ({
    status: 200,
    json: pageOf([NOT_SENT, SENT, ON_ITS_WAY]),
  }));
});

test.describe('without mail', () => {
  test('offers no mail option nor reset link, and says how to do without them', async ({
    admin,
    shell,
  }) => {
    await shell.goto(urls.view('recorrido'));
    await admin.open();
    await expect(admin.actions(/Ana Pérez/).getByRole('button')).toHaveCount(3);
    await expect(admin.region.getByRole('button', { name: /Mandarle un enlace/ })).toHaveCount(0);
    await admin.openSection('Invitaciones');
    await expect(admin.button('Reenviar la invitación de beto@x.com')).toBeVisible();
    await expect(admin.inviteForm().getByLabel('Entrega', { exact: true })).toHaveCount(0);
    await expect(
      admin.region.getByRole('button', { name: /por correo|Pasar a enlace/ }),
    ).toHaveCount(0);
    await expect(admin.row(/beto@x\.com/)).toContainText(
      'No salió: generá un enlace con «Reenviar».',
    );
    await expect(admin.region).toContainText(
      'El taller todavía no manda correos: copiá cada enlace y entregáselo a su persona.',
    );
    await expect(admin.region).toContainText(
      'Para recuperar el acceso de alguien, generá el enlace con la consola del taller (taller:password-reset-link).',
    );
  });
});

test.describe('with mail', () => {
  test.beforeEach(({ api }) => {
    api.features = WITH_MAIL;
  });

  test('invites by mail, says that each invitation goes by mail and which ones hit the cap', async ({
    admin,
    api,
    shell,
  }) => {
    api.on('POST /api/admin/invitations', () => ({
      status: 200,
      json: {
        data: [
          { email: 'nueva@x.com', result: 'created', expiresAt: EXPIRES_AT },
          { email: 'vencida@x.com', result: 'renewed', expiresAt: EXPIRES_AT },
          { email: 'ana@x.com', result: 'rate_limited' },
        ],
      },
    }));
    await shell.goto(urls.view('recorrido'));
    await admin.open();
    await admin.invite(['nueva@x.com', 'vencida@x.com', 'ana@x.com']);
    const [call] = api.callsTo('POST /api/admin/invitations');
    expect(call?.body).toEqual({
      emails: ['nueva@x.com', 'vencida@x.com', 'ana@x.com'],
      role: 'student',
      delivery: 'email',
    });
    expect(call?.user).toBe(String(ADMIN.id));
    const result = admin.dialog('Resultado');
    const items = result.getByRole('listitem');
    await expect(items.nth(0)).toHaveText(
      'nueva@x.com · Invitación creada. Le llega por correo. Vence el 12 de octubre de 2026 a las 12:30.',
    );
    await expect(items.nth(1)).toContainText(
      'Tenía una invitación vencida: la renovamos. Le llega por correo.',
    );
    await expect(items.nth(2)).toHaveText(
      'ana@x.com · No salió: llegaste al tope de 300 correos en 24 horas. Probá más tarde o usá un enlace.',
    );
    await expect(result.getByRole('textbox')).toHaveCount(0);
    await result.getByRole('button', { name: 'Listo' }).click();
    await expect(result).toBeHidden();
  });

  test('shows the 503 with the way of the link, creates nothing and then invites by link', async ({
    admin,
    api,
    pageIssues,
    shell,
  }) => {
    pageIssues.expectIssue(/status of 503/, 'the 503 of a workshop that cannot send mail');
    api.reply('POST /api/admin/invitations', {
      status: 503,
      headers: { 'Retry-After': '3600' },
      json: adminError('mail_unavailable'),
    });
    api.on('POST /api/admin/invitations', () => ({
      status: 200,
      json: {
        data: [
          { email: 'beto2@x.com', result: 'created', expiresAt: EXPIRES_AT, url: linkFor('beto2') },
        ],
      },
    }));
    await shell.goto(urls.view('recorrido'));
    await admin.open();
    await admin.invite(['beto2@x.com']);
    const alert = admin.inviteForm().getByRole('alert');
    await expect(alert).toContainText('El taller no puede mandar correos por ahora.');
    await expect(alert).toContainText('Usá un enlace para copiar.');
    await expect(admin.dialog('Resultado')).toHaveCount(0);
    await expect(admin.inviteForm().getByLabel('Emails', { exact: true })).toHaveValue(
      'beto2@x.com',
    );
    await admin.invite(['beto2@x.com'], 'Alumno', 'Enlace para copiar');
    await expect(
      admin.dialog('Resultado').getByRole('textbox', { name: 'Enlace de beto2@x.com' }),
    ).toHaveValue(linkFor('beto2'));
    expect(api.callsTo('POST /api/admin/invitations').map((each) => each.body)).toEqual([
      { emails: ['beto2@x.com'], role: 'student', delivery: 'email' },
      { emails: ['beto2@x.com'], role: 'student', delivery: 'link' },
    ]);
  });

  test('says whether each mail went out, resends by mail and turns an invitation into a link', async ({
    admin,
    api,
    shell,
  }) => {
    api.on('POST /api/admin/invitations/8/resend', (call) => {
      const { delivery } = call.body as ResendBody;
      const data = { id: 8, email: 'beto@x.com', role: 'student', delivery, expiresAt: EXPIRES_AT };
      return {
        status: 200,
        json: { data: delivery === 'email' ? data : { ...data, url: linkFor('beto-nuevo') } },
      };
    });
    await shell.goto(urls.view('recorrido'));
    await admin.open();
    await admin.openSection('Invitaciones');
    await expect(admin.row(/beto@x\.com/)).toContainText('No salió: reenviala o pasala a enlace.');
    await expect(admin.row(/carla@x\.com/)).toContainText(
      'Entregada al proveedor el 5 de octubre de 2026 a las 12:30.',
    );
    await expect(admin.row(/eva@x\.com/)).toContainText(
      'Por correo, en camino. Si no sale en 24 horas, lo vas a ver acá.',
    );
    await admin.button('Reenviar por correo la invitación de beto@x.com').click();
    await admin
      .dialog('¿Reenviar por correo la invitación de beto@x.com?')
      .getByRole('button', { name: 'Reenviar por correo', exact: true })
      .click();
    await expect(
      admin.notice('Reenviamos la invitación de beto@x.com. Le llega por correo.'),
    ).toBeVisible();
    await expect(admin.button('Reenviar por correo la invitación de beto@x.com')).toBeFocused();
    await admin.button('Pasar a enlace la invitación de beto@x.com').click();
    await admin
      .dialog('¿Pasar a enlace la invitación de beto@x.com?')
      .getByRole('button', { name: 'Pasar a enlace', exact: true })
      .click();
    await expect(
      admin.dialog('Resultado').getByRole('textbox', { name: 'Enlace de beto@x.com' }),
    ).toHaveValue(linkFor('beto-nuevo'));
    const resends = api.callsTo('POST /api/admin/invitations/8/resend');
    expect(resends.map((call) => call.body)).toEqual([{ delivery: 'email' }, { delivery: 'link' }]);
    expect(resends.every((call) => call.user === String(ADMIN.id))).toBe(true);
  });

  test('keeps the link path open when the cap stops a resend by mail', async ({
    admin,
    api,
    pageIssues,
    shell,
  }) => {
    pageIssues.expectIssue(/status of 429/, 'the 429 of the cap of 300 mails');
    api.on('POST /api/admin/invitations/8/resend', () => ({
      status: 429,
      headers: { 'Retry-After': '3600' },
      json: TOO_MANY,
    }));
    await shell.goto(urls.view('recorrido'));
    await admin.open();
    await admin.openSection('Invitaciones');
    await admin.button('Reenviar por correo la invitación de beto@x.com').click();
    const dialog = admin.dialog('¿Reenviar por correo la invitación de beto@x.com?');
    await dialog.getByRole('button', { name: 'Reenviar por correo', exact: true }).click();
    await expect(dialog.getByRole('alert')).toContainText('Podés volver a intentar en 1 hora.');
    await expect(
      dialog.getByRole('button', { name: 'Reenviar por correo', exact: true }),
    ).toBeDisabled();
    await dialog.getByRole('button', { name: 'Cancelar' }).click();
    await expect(admin.notice('Reenviamos')).toHaveCount(0);
    await expect(admin.button('Pasar a enlace la invitación de beto@x.com')).toBeEnabled();
  });

  test('sends a student a reset link after the password, and offers it to no admin nor disabled account', async ({
    admin,
    api,
    pageIssues,
    shell,
  }) => {
    pageIssues.expectIssue(/status of 423/, 'the 423 of the first sensitive action');
    api.reply('POST /api/admin/users/12/password-reset', {
      status: 423,
      json: adminError('password_confirmation_required'),
    });
    api.on('POST /api/admin/users/12/password-reset', () => ({ status: 202 }));
    api.on('POST /api/auth/confirm-password', () => ({ status: 201, json: {} }));
    await shell.goto(urls.view('recorrido'));
    await admin.open();
    await expect(
      admin
        .actions(/Ana Pérez/)
        .getByRole('button')
        .last(),
    ).toHaveText(RESET_ANA);
    await expect(admin.row(/Beto Gómez/).getByRole('button', { name: /Mandarle/ })).toHaveCount(0);
    await expect(admin.row(/Dani Paz/).getByRole('button', { name: /Mandarle/ })).toHaveCount(0);
    await admin.button(RESET_ANA).click();
    await admin
      .dialog('¿Mandarle a Ana Pérez un enlace para elegir contraseña?')
      .getByRole('button', { name: 'Mandar el enlace', exact: true })
      .click();
    await admin.confirmPassword(PASSWORD);
    await expect(
      admin.notice('Le mandamos un enlace a ana@x.com. Vence en 60 minutos.'),
    ).toBeVisible();
    await expect(admin.button(RESET_ANA)).toBeFocused();
    const resets = api.callsTo('POST /api/admin/users/12/password-reset');
    expect(resets).toHaveLength(2);
    expect(resets.every((call) => call.user === String(ADMIN.id) && call.body === undefined)).toBe(
      true,
    );
    expect(api.callsTo('POST /api/auth/confirm-password')).toHaveLength(1);
  });

  test('never says that the reset link went out when the server asks to wait', async ({
    admin,
    api,
    pageIssues,
    shell,
  }) => {
    pageIssues.expectIssue(/status of 429/, 'the 429 of a reset link issued less than 60 s ago');
    api.on('POST /api/admin/users/12/password-reset', () => ({
      status: 429,
      headers: { 'Retry-After': '45' },
      json: TOO_MANY,
    }));
    await shell.goto(urls.view('recorrido'));
    await admin.open();
    await admin.button(RESET_ANA).click();
    const dialog = admin.dialog('¿Mandarle a Ana Pérez un enlace para elegir contraseña?');
    await dialog.getByRole('button', { name: 'Mandar el enlace', exact: true }).click();
    await expect(dialog.getByRole('alert')).toContainText(
      'Podés volver a intentar en 45 segundos.',
    );
    await expect(
      dialog.getByRole('button', { name: 'Mandar el enlace', exact: true }),
    ).toBeDisabled();
    await expect(admin.notice('Le mandamos')).toHaveCount(0);
  });

  for (const width of [320, 390]) {
    test(`fits a long email in the confirmations and the notices at ${width} px`, async ({
      admin,
      api,
      shell,
      page,
    }) => {
      const fits = (target: Locator): Promise<boolean> =>
        target.evaluate((element) => element.scrollWidth <= element.clientWidth);
      api.on('GET /api/admin/users', () => ({
        status: 200,
        json: pageOf([OWN_ROW, adminUser({ id: 20, name: 'María', email: LONG_EMAIL })]),
      }));
      api.on('GET /api/admin/invitations', () => ({
        status: 200,
        json: pageOf([invitation({ id: 11, email: LONG_EMAIL, delivery: 'email' })]),
      }));
      api.on('POST /api/admin/users/20/password-reset', () => ({ status: 202 }));
      api.on('POST /api/admin/invitations/11/resend', () => ({
        status: 200,
        json: {
          data: {
            id: 11,
            email: LONG_EMAIL,
            role: 'student',
            delivery: 'email',
            expiresAt: EXPIRES_AT,
          },
        },
      }));
      await page.setViewportSize({ width, height: 800 });
      await shell.goto(urls.view('recorrido'));
      await admin.open();
      await admin.button('Mandarle un enlace para elegir contraseña a María').click();
      const reset = admin.dialog('¿Mandarle a María un enlace para elegir contraseña?');
      expect(await fits(reset)).toBe(true);
      await reset.getByRole('button', { name: 'Mandar el enlace', exact: true }).click();
      await expect(admin.notice(`Le mandamos un enlace a ${LONG_EMAIL}.`)).toBeVisible();
      expect(await fits(admin.region)).toBe(true);
      await admin.openSection('Invitaciones');
      await admin.button(`Reenviar por correo la invitación de ${LONG_EMAIL}`).click();
      const resend = admin.dialog(`¿Reenviar por correo la invitación de ${LONG_EMAIL}?`);
      expect(await fits(resend)).toBe(true);
      await resend.getByRole('button', { name: 'Reenviar por correo', exact: true }).click();
      await expect(admin.notice(`Reenviamos la invitación de ${LONG_EMAIL}.`)).toBeVisible();
      expect(await fits(admin.region)).toBe(true);
    });
  }

  test('sends the reset link with the keyboard only, and at 320 px the page does not scroll sideways', async ({
    admin,
    api,
    shell,
    page,
  }) => {
    api.on('POST /api/admin/users/12/password-reset', () => ({ status: 202 }));
    await page.setViewportSize({ width: 320, height: 800 });
    await shell.goto(urls.view('recorrido'));
    await admin.open();
    await expect(admin.row(/Ana Pérez/)).toBeVisible();
    expect(
      await admin.region.evaluate((element) => element.scrollWidth <= element.clientWidth),
    ).toBe(true);
    const target = admin.button(RESET_ANA);
    await tabTo(page, target);
    await expect(target).toBeFocused();
    await page.keyboard.press('Enter');
    const dialog = admin.dialog('¿Mandarle a Ana Pérez un enlace para elegir contraseña?');
    await expect(dialog.getByRole('heading')).toBeFocused();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(
      dialog.getByRole('button', { name: 'Mandar el enlace', exact: true }),
    ).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(target).toBeFocused();
    await admin.openSection('Invitaciones');
    await expect(admin.row(/beto@x\.com/)).toBeVisible();
    expect(
      await admin.region.evaluate((element) => element.scrollWidth <= element.clientWidth),
    ).toBe(true);
  });
});
