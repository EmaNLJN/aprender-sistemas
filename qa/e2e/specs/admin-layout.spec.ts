import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../fixtures';
import { ADMIN } from '../lib/api-contract';
import { ANA_ROW, OWN_ROW, adminUser, linkFor, pageOf } from '../lib/admin-contract';
import { urls } from '../lib/urls';

const CLASSROOM = Array.from({ length: 40 }, (_, index) => `alumno${index + 1}@x.com`);
const LONG_NAME = adminUser({
  id: 20,
  name: 'María de los Ángeles Fernández Etcheverry',
  email: 'maria.de.los.angeles.fernandez.etcheverry@universidad.example',
});

async function tabTo(page: Page, target: Locator): Promise<void> {
  for (let presses = 0; presses < 60; presses += 1) {
    if (await target.evaluate((element) => element === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
}

test.use({ sessionAccount: ADMIN });

test.beforeEach(({ api }) => {
  api.on('GET /api/admin/users', () => ({
    status: 200,
    json: pageOf([OWN_ROW, ANA_ROW, LONG_NAME]),
  }));
  api.on('GET /api/admin/invitations', () => ({ status: 200, json: pageOf([]) }));
});

for (const width of [320, 390]) {
  test(`does not scroll sideways at ${width} px and the table scrolls inside its own region`, async ({
    admin,
    shell,
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await shell.goto(urls.view('recorrido'));
    await admin.open();
    await expect(admin.table('Cuentas del taller, por nombre')).toBeVisible();
    expect(
      await admin.region.evaluate((element) => element.scrollWidth <= element.clientWidth),
    ).toBe(true);
    const scroller = admin.region.getByRole('region', { name: 'Cuentas del taller, por nombre' });
    await expect(scroller).toHaveAttribute('tabindex', '0');
    expect(await scroller.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(
      true,
    );
    const fontSize = await admin
      .field('Buscar por nombre o email')
      .evaluate((element) => getComputedStyle(element).fontSize);
    expect(fontSize).toBe('16px');
  });
}

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('has no transitions', async ({ admin, shell }) => {
    await shell.goto(urls.view('recorrido'));
    await admin.open();
    await expect(admin.table('Cuentas del taller, por nombre')).toBeVisible();
    const durations = await admin.region
      .getByRole('button')
      .evaluateAll((buttons) =>
        buttons.map((button) => getComputedStyle(button).transitionDuration),
      );
    expect(durations.length).toBeGreaterThan(0);
    expect(durations.every((duration) => duration === '0s')).toBe(true);
  });
});

test('disables an account with the keyboard only and the focus comes back to the row', async ({
  admin,
  account,
  api,
  shell,
  page,
}) => {
  api.on('PATCH /api/admin/users/12', () => ({
    status: 200,
    json: { data: { ...ANA_ROW, status: 'disabled' } },
  }));
  await shell.goto(urls.view('recorrido'));
  await tabTo(page, account.entry);
  await expect(account.entry).toBeFocused();
  await page.keyboard.press('Enter');
  const administer = page.getByRole('link', { name: 'Administrar el taller' });
  await expect(administer).toBeVisible();
  await tabTo(page, administer);
  await expect(administer).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(admin.title).toBeFocused();
  const target = admin.button('Deshabilitar a Ana Pérez');
  await tabTo(page, target);
  await expect(target).toBeFocused();
  await page.keyboard.press('Enter');
  const dialog = admin.dialog('¿Deshabilitar la cuenta de Ana Pérez?');
  await expect(dialog.getByRole('heading')).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('button', { name: 'Deshabilitar', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(admin.button('Rehabilitar a Ana Pérez')).toBeFocused();
});

test('keeps no name, email or link in the browser after inviting', async ({
  admin,
  api,
  shell,
  page,
}) => {
  const logged: string[] = [];
  page.on('console', (message) => logged.push(message.text()));
  api.on('POST /api/admin/invitations', () => ({
    status: 200,
    json: {
      data: CLASSROOM.map((email) => ({
        email,
        result: 'created',
        expiresAt: '2026-10-12T15:30:00.000Z',
        url: linkFor(email),
      })),
    },
  }));
  await shell.goto(urls.view('recorrido'));
  await admin.open();
  await expect(page).toHaveURL('/#administracion');
  await admin.invite(CLASSROOM);
  await expect(page).toHaveURL('/#administracion');
  const result = admin.dialog('Resultado');
  await result.getByRole('button', { name: 'Listo' }).click();
  await expect(page).toHaveURL('/#administracion');
  await result.getByRole('button', { name: 'Cerrar igual' }).click();
  await expect(result).toBeHidden();
  await expect(page).toHaveURL('/#administracion');
  await admin.button('Cerrar').click();
  await expect(admin.region).toBeHidden();
  const traces = await page.evaluate(() =>
    JSON.stringify({
      local: { ...localStorage },
      session: { ...sessionStorage },
      cookie: document.cookie,
      url: location.href,
      state: history.state as unknown,
    }),
  );
  for (const email of [...CLASSROOM, ANA_ROW.name, ANA_ROW.email])
    expect(traces).not.toContain(email);
  expect(traces).not.toContain('invitacion=');
  expect(logged.filter((text) => text.includes('invitacion=') || text.includes('@x.com'))).toEqual(
    [],
  );
});
