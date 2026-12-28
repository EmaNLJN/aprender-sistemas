import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../fixtures';
import { STUDENT } from '../lib/api-contract';
import { urls } from '../lib/urls';

const SENT =
  'Si el email corresponde a una cuenta, te llega un enlace para elegir una contraseña nueva. Vence en 60 minutos.';
const ACCEPTED = {
  status: 202,
  json: {
    message:
      'Si hay una cuenta con ese email, te mandamos un enlace para elegir otra contraseña. Revisá tu correo en unos minutos.',
  },
};
const NO_MAIL_HINT =
  '¿Te olvidaste la contraseña? Pedile un enlace nuevo a quien administra el taller.';
const WITH_MAIL = { passwordReset: true, registration: false };

async function tabTo(page: Page, target: Locator): Promise<void> {
  for (let step = 0; step < 12; step += 1) {
    if (await target.evaluate((element) => element === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  await expect(target).toBeFocused();
}

test.use({ sessionAccount: null });

test.describe('without mail', () => {
  test('the sign-in offers no «¿Te olvidaste la contraseña?» button nor link, only the way without mail', async ({
    access,
    page,
  }) => {
    await page.goto(urls.view('recorrido'));
    await expect(access.heading('Ingresá al taller')).toBeVisible();
    await expect(
      page.getByRole('button', { name: '¿Te olvidaste la contraseña?', exact: true }),
    ).toHaveCount(0);
    await expect(
      page.getByRole('link', { name: '¿Te olvidaste la contraseña?', exact: true }),
    ).toHaveCount(0);
    await expect(page.getByText(NO_MAIL_HINT)).toBeVisible();
  });
});

test.describe('with mail', () => {
  test.beforeEach(({ api }) => {
    api.features = WITH_MAIL;
  });

  test('sends the email without X-Taller-User and shows the same text for an email with an account and one without', async ({
    access,
    api,
    page,
  }) => {
    api.on('POST /api/auth/forgot-password', () => ACCEPTED);
    await page.goto(urls.view('recorrido'));
    await access.requestResetLink(STUDENT.email);
    await expect(access.layer().getByRole('status')).toHaveText(SENT);
    await access.button('Volver al ingreso').click();
    await access.requestResetLink('nadie@x.com');
    await expect(access.layer().getByRole('status')).toHaveText(SENT);
    const calls = api.callsTo('POST /api/auth/forgot-password');
    expect(calls.map((call) => call.body)).toEqual([
      { email: STUDENT.email },
      { email: 'nadie@x.com' },
    ]);
    expect(calls.map((call) => call.user)).toEqual([undefined, undefined]);
    expect(calls[0]?.xsrf).toBe(api.xsrfValue());
  });

  test('shows the message of the server and the way without mail when the taller cannot send mail', async ({
    access,
    api,
    pageIssues,
    page,
  }) => {
    pageIssues.expectIssue(/status of 503/, 'the 503 mail_unavailable of the reset link');
    api.on('POST /api/auth/forgot-password', () => ({
      status: 503,
      headers: { 'Retry-After': '3600' },
      json: { message: 'El taller no puede mandar correos por ahora.', code: 'mail_unavailable' },
    }));
    await page.goto(urls.view('recorrido'));
    await access.requestResetLink(STUDENT.email);
    const alert = access.alert();
    await expect(alert).toContainText('El taller no puede mandar correos por ahora.');
    await expect(alert).toContainText('Pedile el enlace a quien administra el taller.');
    await expect(access.button('Mandarme el enlace')).toBeEnabled();
  });

  test('waits for Retry-After after too many requests', async ({
    access,
    api,
    pageIssues,
    page,
  }) => {
    pageIssues.expectIssue(/status of 429/, 'the 429 of the reset link');
    await page.clock.install();
    api.on('POST /api/auth/forgot-password', () => ({
      status: 429,
      headers: { 'Retry-After': '60' },
      json: {
        message: 'Demasiados intentos. Esperá un momento antes de volver a probar.',
        code: 'too_many_requests',
      },
    }));
    await page.goto(urls.view('recorrido'));
    await access.requestResetLink(STUDENT.email);
    await expect(access.alert()).toContainText('Podés volver a intentar en 1 minuto.');
    const send = access.button('Mandarme el enlace');
    await expect(send).toBeDisabled();
    await page.clock.fastForward(60_000);
    await expect(send).toBeEnabled();
  });

  test.describe('at 320 px', () => {
    test.use({ viewport: { width: 320, height: 760 } });

    test('asks for the link with the keyboard alone, without sideways scrolling', async ({
      access,
      api,
      page,
    }) => {
      api.on('POST /api/auth/forgot-password', () => ACCEPTED);
      await page.goto(urls.view('recorrido'));
      await expect(access.field('Email')).toBeFocused();
      await page.keyboard.type(STUDENT.email);
      await tabTo(page, access.button('¿Te olvidaste la contraseña?'));
      await page.keyboard.press('Enter');
      await expect(access.heading('Recuperá tu contraseña')).toBeVisible();
      await expect(access.field('Email')).toBeFocused();
      await expect(access.field('Email')).toHaveValue(STUDENT.email);
      await page.keyboard.press('Enter');
      await expect(access.layer().getByRole('status')).toBeFocused();
      expect(
        await access.layer().evaluate((element) => element.scrollWidth - element.clientWidth),
      ).toBeLessThanOrEqual(0);
    });
  });
});
