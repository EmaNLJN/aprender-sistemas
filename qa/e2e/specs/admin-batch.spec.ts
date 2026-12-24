import type { Locator, Page } from '@playwright/test';
import type { ApiCall } from '../fixtures/api-double';
import { expect, test } from '../fixtures';
import { ADMIN } from '../lib/api-contract';
import { ANA_ROW, OWN_ROW, adminError, invitation, linkFor, pageOf } from '../lib/admin-contract';
import { closedGate, type Gate } from '../lib/gate';
import { urls } from '../lib/urls';
import type { AdminPage } from '../pages/admin';

const PASSWORD = 'una frase larga para el taller';
const BATCH = ['nueva1@x.com', 'nueva2@x.com'];
const PENDING_ADMIN = invitation({ id: 7, email: 'root@x.com', role: 'admin' });
const PENDING = invitation({ id: 8, email: 'beto@x.com' });
const QUESTION = '¿Cerrar? Los enlaces no se vuelven a mostrar.';

function createdFor(call: ApiCall) {
  const { emails } = call.body as { emails: string[] };
  const data = emails.map((email) => ({
    email,
    result: 'created',
    expiresAt: '2026-10-12T15:30:00.000Z',
    url: linkFor(email),
  }));
  return { status: 200, json: { data } };
}

/** A modal dialog on top makes the rest inert: it takes neither the pointer nor the focus. */
async function expectUnreachable(control: Locator): Promise<void> {
  await control.scrollIntoViewIfNeeded();
  const hit = await control.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    return element.contains(top);
  });
  expect(hit).toBe(false);
  await control.focus();
  await expect(control).not.toBeFocused();
}

async function expectLinks(admin: AdminPage): Promise<void> {
  const result = admin.dialog('Resultado');
  for (const email of BATCH) {
    await expect(result.getByRole('textbox', { name: `Enlace de ${email}` })).toHaveValue(
      linkFor(email),
    );
  }
}

async function pressEscape(page: Page, times: number): Promise<void> {
  for (let press = 0; press < times; press += 1) await page.keyboard.press('Escape');
}

/** Every `down` after the first one reaches the page as an auto-repeated key. */
async function holdEscape(page: Page, repeats: number): Promise<void> {
  for (let repeat = 0; repeat <= repeats; repeat += 1) await page.keyboard.down('Escape');
  await page.keyboard.up('Escape');
}

test.use({ sessionAccount: ADMIN });

test.beforeEach(({ api }) => {
  api.on('GET /api/admin/users', () => ({ status: 200, json: pageOf([OWN_ROW, ANA_ROW]) }));
  api.on('GET /api/admin/invitations', () => ({
    status: 200,
    json: pageOf([PENDING_ADMIN, PENDING]),
  }));
});

test.describe('while the batch is being created', () => {
  let answer: Gate;

  test.beforeEach(({ api }) => {
    answer = closedGate();
    api.on('POST /api/admin/invitations', async (call) => {
      await answer.opened;
      return createdFor(call);
    });
  });

  test('cannot be left, neither with the sections, «Cerrar» nor Esc', async ({
    admin,
    shell,
    page,
  }) => {
    await shell.goto(urls.view('recorrido'));
    await admin.open();
    await admin.invite(BATCH);
    const creating = admin.dialog('Crear las invitaciones');
    await expect(creating.getByText('Creando…')).toBeVisible();
    await expectUnreachable(admin.button('Cuentas'));
    await expectUnreachable(admin.button('Cerrar'));
    await pressEscape(page, 7);
    await expect(creating).toBeVisible();
    await expect(admin.region).toBeVisible();
    answer.open();
    await expectLinks(admin);
  });

  for (const [what, name] of [
    ['another invitation cannot be revoked', 'Revocar la invitación de beto@x.com'],
    ['another link cannot be generated', 'Reenviar la invitación de root@x.com'],
  ] as const) {
    test(`${what}, so the links of the batch are not lost`, async ({ admin, shell }) => {
      await shell.goto(urls.view('recorrido'));
      await admin.open();
      await admin.openSection('Invitaciones');
      await expect(admin.row(/beto@x\.com/)).toBeVisible();
      await admin.invite(BATCH);
      await expect(admin.dialog('Crear las invitaciones')).toBeVisible();
      await expectUnreachable(admin.button(name));
      answer.open();
      await expectLinks(admin);
    });
  }
});

test('asks for the password of the batch in its own dialog and sends the same batch again', async ({
  admin,
  api,
  pageIssues,
  shell,
}) => {
  pageIssues.expectIssue(/status of 423/, 'the 423 of an admin batch');
  const answer = closedGate();
  api.on('POST /api/admin/invitations', async (call) => {
    if (api.callsTo('POST /api/admin/invitations').length > 1) return createdFor(call);
    await answer.opened;
    return { status: 423, json: adminError('password_confirmation_required') };
  });
  api.on('POST /api/auth/confirm-password', () => ({ status: 201, json: {} }));
  await shell.goto(urls.view('recorrido'));
  await admin.open();
  await admin.openSection('Invitaciones');
  await expect(admin.row(/root@x\.com/)).toBeVisible();
  await admin.invite(BATCH, 'Admin');
  await expect(admin.dialog('Crear las invitaciones')).toBeVisible();
  await expectUnreachable(admin.button('Reenviar la invitación de root@x.com'));
  answer.open();
  await admin.confirmPassword(PASSWORD);
  await expectLinks(admin);
  const batch = { emails: BATCH, role: 'admin', delivery: 'link' };
  expect(api.callsTo('POST /api/admin/invitations').map((call) => call.body)).toEqual([
    batch,
    batch,
  ]);
});

test.describe('Esc with the links on screen', () => {
  test.beforeEach(async ({ admin, api, shell }) => {
    api.on('POST /api/admin/invitations', createdFor);
    await shell.goto(urls.view('recorrido'));
    await admin.open();
    await admin.invite(BATCH);
    await expect(admin.dialog('Resultado')).toBeVisible();
  });

  test('alternates between asking and going back over seven presses', async ({ admin, page }) => {
    const question = admin.dialog('Resultado').getByText(QUESTION);
    for (let press = 1; press <= 7; press += 1) {
      await page.keyboard.press('Escape');
      await expect(question).toBeVisible({ visible: press % 2 === 1 });
      await expectLinks(admin);
    }
  });

  test('counts a key held down over eight repeats as one press', async ({ admin, page }) => {
    await holdEscape(page, 8);
    await expect(admin.dialog('Resultado').getByText(QUESTION)).toBeVisible();
    await expectLinks(admin);
    await expect(admin.region).toBeVisible();
  });
});

for (const [how, press] of [
  ['seven presses of Esc', (page: Page) => pressEscape(page, 7)],
  ['Esc held down over eight repeats', (page: Page) => holdEscape(page, 8)],
] as const) {
  test(`closes nothing with ${how} while a change is on its way`, async ({
    admin,
    api,
    shell,
    page,
  }) => {
    const answer = closedGate();
    api.on('PATCH /api/admin/users/12', async () => {
      await answer.opened;
      return { status: 200, json: { data: { ...ANA_ROW, status: 'disabled' } } };
    });
    await shell.goto(urls.view('recorrido'));
    await admin.open();
    await admin.button('Deshabilitar a Ana Pérez').click();
    const dialog = admin.dialog('¿Deshabilitar la cuenta de Ana Pérez?');
    await dialog.getByRole('button', { name: 'Deshabilitar', exact: true }).click();
    await expect(dialog.getByRole('button', { name: 'Deshabilitando…' })).toBeDisabled();
    await press(page);
    await expect(dialog).toBeVisible();
    await expect(admin.region).toBeVisible();
    answer.open();
    await expect(admin.notice('La cuenta de Ana Pérez quedó deshabilitada.')).toBeVisible();
    await expect(admin.row(/Ana Pérez/)).toContainText('Deshabilitada');
    expect(api.callsTo('PATCH /api/admin/users/12')).toHaveLength(1);
  });
}
