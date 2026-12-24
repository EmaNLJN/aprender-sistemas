import type { ApiDouble, ApiReply, ApiRoute } from '../fixtures/api-double';
import type { StorageControl } from '../fixtures/storage-control';
import { expect, test } from '../fixtures';
import { ADMIN, MESSAGES, STUDENT, errorBody, type ApiCode } from '../lib/api-contract';
import { frozenProgress } from '../lib/curriculum';
import { documentWasReloaded, markDocument } from '../lib/document-marker';
import { E2E_PASSWORD } from '../lib/method-files';
import { urls } from '../lib/urls';
import type { MethodPage } from '../pages/method';

const RESET_DONE = 'Progreso reiniciado. Un nuevo comienzo.';
const UNREACHABLE =
  'No pudimos borrar tu progreso: el taller no responde. No se borró nada; probá de nuevo más tarde.';
const RESET_UNKNOWN =
  'No sabemos si se llegó a borrar tu progreso de la cuenta: el taller no respondió. En este navegador no se borró nada; probá de nuevo para terminar.';
const WRONG_PASSWORD = 'La contraseña no es correcta.';
const EPOCH_MOVED =
  'Tu progreso de la cuenta se acaba de borrar desde otra pestaña o dispositivo. No se borró nada de este navegador: si querés, volvé a confirmar.';
const CONFIRM: ApiRoute = 'POST /api/auth/confirm-password';
const READ: ApiRoute = 'GET /api/progress';
const RESET: ApiRoute = 'POST /api/progress/reset';
const LATER: Record<string, readonly ApiRoute[]> = {
  [CONFIRM]: [READ, RESET],
  [READ]: [RESET],
  [RESET]: [],
};
const SYNC: ApiRoute = 'POST /api/sync';
const SYNC_RECORDS = ['copia', 'cola', 'copia-epoca'];
const BLANK_ROUTE = {
  version: 1,
  language: 'rust',
  completed: [],
  milestones: [],
  favorites: [],
  quizAnswers: {},
  notes: { rust: { learned: '', next: '' }, go: { learned: '', next: '' } },
  minutes: 25,
};
// The v1 keys of before the account, already imported by another one: nobody asks about them.
const V1_LEFT = {
  ...frozenProgress,
  'taller-v1-importado-marca': JSON.stringify({ userId: 999 }),
};
const PROGRESS_ROUTES: readonly string[] = [CONFIRM, READ, RESET];

// The boot reads the progress too: what a reset asks for counts from the opening of the confirmation.
let callsBeforeOpening = 0;

async function openConfirmation(method: MethodPage, api: ApiDouble): Promise<void> {
  callsBeforeOpening = api.calls.length;
  await method.resetProgress().click();
}

function routesSinceOpening(api: ApiDouble): string[] {
  return api.calls.slice(callsBeforeOpening).map((call) => `${call.method} ${call.path}`);
}

function sinceOpening(api: ApiDouble, route: ApiRoute): string[] {
  return routesSinceOpening(api).filter((sent) => sent === route);
}

function progressCalls(api: ApiDouble): string[] {
  return routesSinceOpening(api).filter((route) => PROGRESS_ROUTES.includes(route));
}

function failure(code: ApiCode, status: number, headers?: Record<string, string>): ApiReply {
  return { status, json: errorBody(code), headers };
}

function holdRoute(api: ApiDouble, route: ApiRoute, reply: ApiReply): () => void {
  let release: () => void = () => undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  api.on(route, async () => {
    await held;
    return reply;
  });
  return () => release();
}

async function confirmWithPassword(method: MethodPage, api: ApiDouble): Promise<void> {
  await openConfirmation(method, api);
  await method.password.fill(E2E_PASSWORD);
  await method.confirmReset().click();
}

// Every key of the browser but the records of the sync: the account space and the real v1 keys.
async function browserKeys(storage: StorageControl): Promise<Record<string, string>> {
  const records = SYNC_RECORDS.map((name) => storage.spaceKey(name));
  return Object.fromEntries(
    Object.entries(await storage.rawSnapshot()).filter(([key]) => !records.includes(key)),
  );
}

function spaceOf(snapshot: Record<string, string>, userId: number): string[] {
  return Object.keys(snapshot).filter((key) => key.startsWith(`taller-v2:${userId}:`));
}

async function expectProgressDeleted(storage: StorageControl): Promise<void> {
  const stored = await browserKeys(storage);
  const route = storage.spaceKey('taller-learning-v1');
  expect(spaceOf(stored, STUDENT.id)).toEqual([route]);
  const { [route]: saved, ...outsideTheSpace } = stored;
  expect(JSON.parse(saved ?? 'null')).toEqual(BLANK_ROUTE);
  expect(outsideTheSpace).toEqual(V1_LEFT);
}

test.beforeEach(async ({ storage }) => {
  await storage.seed({ ...frozenProgress, 'taller-campaign-v1': '{roto' });
  await storage.seedRaw(V1_LEFT);
});

test('opens with the texts of L8 and focuses the password field', async ({ shell, method }) => {
  await shell.goto(urls.view('metodo'));
  await method.resetProgress().click();
  await expect(method.confirmation).toContainText(
    'Se borrarán los pasos, favoritos, notas, campaña, talleres de Sistemas y ejercicios del laboratorio de ambos lenguajes en este navegador y en tu cuenta. Podés exportarlos antes.',
  );
  await expect(method.confirmation).toContainText(
    'No se borran el historial de tus ejecuciones ni las copias que importaste: quedan en el servidor el tiempo que dice el aviso de privacidad. Para borrarlos, borrá tu cuenta desde «Tu cuenta».',
  );
  await expect(method.password).toBeFocused();
});

test('confirms the password, reads the epoch, resets with it and only then deletes this browser', async ({
  shell,
  method,
  storage,
  api,
}) => {
  const release = holdRoute(api, RESET, { status: 200, json: { epoch: 2, revision: 1 } });
  await shell.goto(urls.view('metodo'));
  const before = await browserKeys(storage);
  await confirmWithPassword(method, api);
  await expect(method.confirmation.getByRole('button', { name: 'Borrando…' })).toBeDisabled();
  expect(await browserKeys(storage)).toEqual(before);
  release();
  await expect(shell.toast).toHaveText(RESET_DONE);
  expect(progressCalls(api)).toEqual([CONFIRM, READ, RESET, READ]);
  const [confirm] = api.callsTo(CONFIRM);
  const [reset] = api.callsTo(RESET);
  expect(confirm?.body).toEqual({ password: E2E_PASSWORD });
  expect(confirm?.user).toBe(String(STUDENT.id));
  expect(reset?.body).toEqual({ format: 2, epoch: 1 });
  expect(reset?.user).toBe(String(STUDENT.id));
  expect(reset?.xsrf).toBe(api.xsrfValue());
  await expectProgressDeleted(storage);
  await expect(method.confirmation).toBeHidden();
  await expect(method.resetProgress()).toBeFocused();
});

test('Review Focus 2: while the reset waits, neither Esc twice nor «Conservar mi avance» closes the confirmation', async ({
  shell,
  method,
  storage,
  page,
  api,
}) => {
  const release = holdRoute(api, RESET, { status: 200, json: { epoch: 2, revision: 1 } });
  await shell.goto(urls.view('metodo'));
  const before = await browserKeys(storage);
  await confirmWithPassword(method, api);
  await expect(method.confirmation.getByRole('button', { name: 'Borrando…' })).toBeDisabled();
  await expect(method.keepProgress()).toBeDisabled();
  await expect(method.password).toHaveAttribute('readonly', '');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(method.confirmation).toBeVisible();
  expect(await browserKeys(storage)).toEqual(before);
  release();
  await expect(shell.toast).toHaveText(RESET_DONE);
});

test('cancelling sends no request and deletes nothing', async ({ shell, method, storage, api }) => {
  await shell.goto(urls.view('metodo'));
  const before = await browserKeys(storage);
  await openConfirmation(method, api);
  await method.password.fill(E2E_PASSWORD);
  await method.keepProgress().click();
  await expect(method.confirmation).toBeHidden();
  expect(progressCalls(api)).toEqual([]);
  expect(await browserKeys(storage)).toEqual(before);
});

interface Failure {
  readonly name: string;
  readonly route: ApiRoute;
  readonly reply: ApiReply | 'network';
  readonly issue: RegExp;
  readonly field?: string;
  readonly alert?: string;
  readonly wait?: string;
  readonly keepsPassword?: boolean;
  readonly reload?: boolean;
  readonly blocked?: boolean;
}

const FAILURES: readonly Failure[] = [
  {
    name: 'a wrong password (422)',
    route: CONFIRM,
    reply: failure('auth_failed', 422),
    issue: /status of 422/,
    field: WRONG_PASSWORD,
  },
  {
    name: 'an expired confirmation (423)',
    route: RESET,
    reply: failure('password_confirmation_required', 423),
    issue: /status of 423/,
    field: MESSAGES.password_confirmation_required,
  },
  {
    name: 'the daily limit (429)',
    route: RESET,
    reply: failure('too_many_requests', 429, { 'Retry-After': '3600' }),
    issue: /status of 429/,
    alert: MESSAGES.too_many_requests,
    wait: 'Podés volver a intentar en 1 hora.',
    blocked: true,
  },
  {
    name: 'another account (409 account_mismatch)',
    route: CONFIRM,
    reply: failure('account_mismatch', 409),
    issue: /status of 409/,
    alert: MESSAGES.account_mismatch,
    reload: true,
  },
  {
    name: 'another tab that reset first (409 epoch_mismatch)',
    route: RESET,
    reply: { status: 409, json: { ...errorBody('epoch_mismatch'), epoch: 3, revision: 9 } },
    issue: /status of 409/,
    alert: EPOCH_MOVED,
  },
  {
    name: 'an outdated tab (409 client_outdated)',
    route: RESET,
    reply: failure('client_outdated', 409),
    issue: /status of 409/,
    alert: MESSAGES.client_outdated,
    reload: true,
  },
  {
    name: 'an unverified email (403)',
    route: READ,
    reply: failure('email_unverified', 403),
    issue: /status of 403/,
    alert: MESSAGES.email_unverified,
  },
  {
    name: 'a disabled account (403)',
    route: CONFIRM,
    reply: failure('account_disabled', 403),
    issue: /status of 403/,
    alert: MESSAGES.account_disabled,
    reload: true,
  },
  {
    name: 'a server error (500)',
    route: CONFIRM,
    reply: failure('server_error', 500),
    issue: /status of 500/,
    alert: UNREACHABLE,
    keepsPassword: true,
  },
  {
    name: 'content not imported yet (503)',
    route: READ,
    reply: failure('content_not_imported', 503, { 'Retry-After': '60' }),
    issue: /status of 503/,
    alert: UNREACHABLE,
    keepsPassword: true,
  },
  {
    name: 'a gateway page (502)',
    route: RESET,
    reply: { status: 502, body: '<html>Bad Gateway</html>', contentType: 'text/html' },
    issue: /status of 502/,
    alert: RESET_UNKNOWN,
    keepsPassword: true,
  },
  {
    name: 'a server error on the reset (500)',
    route: RESET,
    reply: failure('server_error', 500),
    issue: /status of 500/,
    alert: RESET_UNKNOWN,
    keepsPassword: true,
  },
  {
    name: 'no network on the confirmation',
    route: CONFIRM,
    reply: 'network',
    issue: /net::ERR_FAILED/,
    alert: UNREACHABLE,
    keepsPassword: true,
  },
  {
    name: 'no network',
    route: RESET,
    reply: 'network',
    issue: /net::ERR_FAILED/,
    alert: RESET_UNKNOWN,
    keepsPassword: true,
  },
];

async function expectRefusal(method: MethodPage, item: Failure): Promise<void> {
  const focused =
    item.field === undefined ? method.confirmation.getByRole('alert') : method.password;
  await expect(focused).toBeFocused();
  if (item.field !== undefined) {
    await expect(method.confirmation.getByText(item.field)).toBeVisible();
    await expect(method.password).toHaveAttribute('aria-invalid', 'true');
  }
  if (item.alert !== undefined)
    await expect(method.confirmation.getByRole('alert')).toContainText(item.alert);
  if (item.wait !== undefined)
    await expect(method.confirmation.getByRole('alert')).toContainText(item.wait);
  if (item.keepsPassword === true) await expect(method.password).toHaveValue(E2E_PASSWORD);
  if (item.reload === true)
    await expect(method.confirmation.getByRole('button', { name: 'Recargar' })).toBeVisible();
  if (item.blocked === true) await expect(method.confirmReset()).toBeDisabled();
  else await expect(method.confirmReset()).toBeEnabled();
}

for (const item of FAILURES) {
  test(`with ${item.name} keeps the confirmation open and deletes nothing`, async ({
    shell,
    method,
    storage,
    api,
    page,
    pageIssues,
  }) => {
    pageIssues.expectIssue(item.issue, `the answer to ${item.route}: ${item.name}`);
    const path = item.route.slice(item.route.indexOf('/'));
    await shell.goto(urls.view('metodo'));
    if (item.reply === 'network') await page.route(`**${path}`, (route) => route.abort());
    else api.reply(item.route, item.reply, item.reply);
    const before = await browserKeys(storage);
    await confirmWithPassword(method, api);
    await expectRefusal(method, item);
    await expect(method.confirmation).toBeVisible();
    if (item.reply !== 'network') expect(sinceOpening(api, item.route)).toHaveLength(1);
    for (const later of LATER[item.route] ?? []) expect(sinceOpening(api, later)).toEqual([]);
    expect(await browserKeys(storage)).toEqual(before);
    await expect(shell.toast).not.toHaveText(RESET_DONE);

    if (item.blocked !== true) {
      await method.confirmReset().click();
      if (item.reply !== 'network')
        await expect.poll(() => sinceOpening(api, item.route).length).toBe(2);
      await expectRefusal(method, item);
      expect(await browserKeys(storage)).toEqual(before);
    }
    await page.keyboard.press('Escape');
    await expect(method.confirmation).toBeHidden();
    await expect(method.resetProgress()).toBeFocused();
    expect(await browserKeys(storage)).toEqual(before);
  });
}

test('with a 401 asks to sign in and, with the same account, keeps the confirmation open with an empty field', async ({
  shell,
  method,
  storage,
  api,
  access,
  page,
  pageIssues,
}) => {
  pageIssues.expectIssue(/status of 401/, 'the 401 of the confirmation');
  api.reply(CONFIRM, failure('unauthenticated', 401));
  await shell.goto(urls.view('metodo'));
  const before = await browserKeys(storage);
  await confirmWithPassword(method, api);
  await expect(access.heading('Ingresá al taller')).toBeVisible();
  await access.button('Aviso de privacidad').click();
  const notice = page.getByRole('dialog', { name: 'Aviso de privacidad' });
  await expect(notice).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(notice).toBeHidden();
  await access.signIn(STUDENT.email, 'una contraseña de prueba');
  await expect(access.heading('Ingresá al taller')).toBeHidden();
  await expect(method.confirmation).toBeVisible();
  await expect(method.password).toHaveValue('');
  await expect(method.confirmReset()).toBeEnabled();
  expect(api.callsTo(CONFIRM)).toHaveLength(1);
  expect(sinceOpening(api, READ)).toEqual([]);
  expect(await browserKeys(storage)).toEqual(before);
  await expect(method.password).toBeFocused();

  await method.password.fill(E2E_PASSWORD);
  await method.confirmReset().click();
  await expect(shell.toast).toHaveText(RESET_DONE);
  await expectProgressDeleted(storage);
});

test('with a 401 and another account signing in, reloads the document without deleting anything', async ({
  shell,
  method,
  storage,
  api,
  access,
  page,
  pageIssues,
}) => {
  pageIssues.expectIssue(/status of 401/, 'the 401 of the reset');
  api.reply(RESET, failure('unauthenticated', 401));
  api.signInAccount = ADMIN;
  // A change that has not reached the server keeps the space of the first account (D1, FR-069).
  api.on(SYNC, () => new Promise<ApiReply>(() => undefined));
  await shell.goto(urls.view('metodo'));
  await method.nextNote.pressSequentially('x');
  const before = await browserKeys(storage);
  expect(spaceOf(before, STUDENT.id)).not.toEqual([]);
  await confirmWithPassword(method, api);
  await expect(access.heading('Ingresá al taller')).toBeVisible();
  await markDocument(page);
  await Promise.all([
    page.waitForEvent('framenavigated', (frame) => frame === page.mainFrame()),
    access.signIn(ADMIN.email, 'una contraseña de prueba'),
  ]);
  await page.waitForLoadState('load');
  expect(await documentWasReloaded(page)).toBe(true);
  await expect(method.journalHeading('Rust')).toBeVisible();
  await expect(method.learnedNote).toHaveValue('');
  await expect(method.nextNote).toHaveValue('');
  await expect(page.locator('#sidebar-completed')).toHaveText('0 de 12');
  const after = await browserKeys(storage);
  expect(spaceOf(after, ADMIN.id)).toEqual([]);
  expect(after).toEqual(before);
});

const EXPIRED_TOKEN = failure('csrf_token_mismatch', 419);

test('an expired token on the reset is renewed once and the reset goes through', async ({
  shell,
  method,
  storage,
  api,
  pageIssues,
}) => {
  pageIssues.expectIssue(/status of 419/, 'the expired token of the reset');
  api.reply(RESET, EXPIRED_TOKEN);
  await shell.goto(urls.view('metodo'));
  await confirmWithPassword(method, api);
  await expect(shell.toast).toHaveText(RESET_DONE);
  expect(progressCalls(api)).toEqual([CONFIRM, READ, RESET, RESET, READ]);
  await expectProgressDeleted(storage);
});

test('a token that stays expired after renewing deletes nothing', async ({
  shell,
  method,
  storage,
  api,
  pageIssues,
}) => {
  pageIssues.expectIssue(/status of 419/, 'the two expired tokens of the reset');
  api.reply(RESET, EXPIRED_TOKEN, EXPIRED_TOKEN);
  await shell.goto(urls.view('metodo'));
  const before = await browserKeys(storage);
  await confirmWithPassword(method, api);
  await expect(method.confirmation.getByRole('alert')).toContainText(MESSAGES.csrf_token_mismatch);
  expect(api.callsTo(RESET)).toHaveLength(2);
  expect(await browserKeys(storage)).toEqual(before);
});

test('after a reset with no answer, confirming again uses the new epoch and only then deletes', async ({
  shell,
  method,
  storage,
  api,
  pageIssues,
}) => {
  pageIssues.expectIssue(/status of 502/, 'the lost answer of the first reset');
  api.reply(RESET, { status: 502, body: '<html>Bad Gateway</html>', contentType: 'text/html' });
  await shell.goto(urls.view('metodo'));
  const before = await browserKeys(storage);
  await confirmWithPassword(method, api);
  await expect(method.confirmation.getByRole('alert')).toContainText(RESET_UNKNOWN);
  expect(await browserKeys(storage)).toEqual(before);

  api.reply(READ, {
    status: 200,
    json: { userId: STUDENT.id, epoch: 2, revision: 1, resetAt: '2026-03-04T05:06:07.000Z' },
  });
  await method.confirmReset().click();
  await expect(shell.toast).toHaveText(RESET_DONE);
  expect(api.callsTo(RESET).map((call) => call.body)).toEqual([
    { format: 2, epoch: 1 },
    { format: 2, epoch: 2 },
  ]);
  await expectProgressDeleted(storage);
});

const RESET_REPLY: ApiReply = { status: 200, json: { epoch: 2, revision: 1 } };
// Long enough for the requests that would follow a released reply: nothing on screen announces them.
const AFTER_RELEASE_MS = 1000;

async function confirmAndGoBack(method: MethodPage, api: ApiDouble, held: ApiRoute): Promise<void> {
  await confirmWithPassword(method, api);
  await expect.poll(() => sinceOpening(api, held).length).toBe(1);
  await method.page.goBack();
  await expect(method.page.locator('#confirm-dialog')).toHaveCount(0);
}

const BEFORE_THE_RESET: readonly { readonly name: string; route: ApiRoute; reply: ApiReply }[] = [
  { name: 'the password', route: CONFIRM, reply: { status: 201, json: {} } },
  {
    name: 'the epoch read',
    route: READ,
    reply: { status: 200, json: { userId: STUDENT.id, epoch: 1, revision: 0, resetAt: null } },
  },
];

for (const item of BEFORE_THE_RESET) {
  test(`going Back while ${item.name} is in flight sends no reset and deletes nothing`, async ({
    shell,
    method,
    storage,
    api,
    page,
  }) => {
    await shell.goto(urls.view('recorrido'));
    await shell.openFromMenu('metodo');
    const release = holdRoute(api, item.route, item.reply);
    const before = await browserKeys(storage);
    // The broken campaign seeded above already left its load notice in the toast.
    const loadNotice = await shell.toast.innerText();
    await confirmAndGoBack(method, api, item.route);
    release();
    await page.waitForTimeout(AFTER_RELEASE_MS);
    expect(api.callsTo(RESET)).toEqual([]);
    expect(await browserKeys(storage)).toEqual(before);
    await expect(shell.toast).toHaveText(loadNotice);
  });
}

for (const [view, eyebrow] of [
  ['recorrido', 'Tu taller de'],
  ['laboratorio', 'Laboratorio ·'],
] as const) {
  test(`going Back to #${view} with the reset sent deletes on the 200 and leaves the view in the language of the sidebar`, async ({
    shell,
    method,
    storage,
    api,
    page,
  }) => {
    const release = holdRoute(api, RESET, RESET_REPLY);
    const main = page.locator('#main');
    await shell.goto(urls.view(view));
    await expect(main).toContainText(new RegExp(`${eyebrow} Go`, 'i'));
    await shell.openFromMenu('metodo');
    await confirmAndGoBack(method, api, RESET);
    release();
    await expect(shell.toast).toHaveText(RESET_DONE);
    await expectProgressDeleted(storage);
    await expect(page.locator('#sidebar-language')).toHaveText('RUST');
    await expect(shell.body).toHaveAttribute('data-language', 'rust');
    await expect(main).toContainText(new RegExp(`${eyebrow} Rust`, 'i'));
    await expect(main).toBeFocused();
  });
}

test('going Back to #sistemas with the reset sent leaves the URL in the language of the sidebar', async ({
  shell,
  method,
  api,
  page,
}) => {
  const release = holdRoute(api, RESET, RESET_REPLY);
  await shell.goto(urls.workshop('go'));
  await shell.openFromMenu('metodo');
  await confirmAndGoBack(method, api, RESET);
  release();
  await expect(shell.toast).toHaveText(RESET_DONE);
  await expect(page).toHaveURL(/lenguaje=rust/);
  await expect(shell.body).toHaveAttribute('data-language', 'rust');
});

test('going Back with the reset sent and losing the answer says so in a notice and deletes nothing', async ({
  shell,
  method,
  storage,
  api,
  pageIssues,
}) => {
  pageIssues.expectIssue(/net::ERR_FAILED/, 'the lost answer of the reset');
  const release = holdRoute(api, RESET, { status: 502, abort: true });
  await shell.goto(urls.view('recorrido'));
  await shell.openFromMenu('metodo');
  const before = await browserKeys(storage);
  await confirmAndGoBack(method, api, RESET);
  release();
  await expect(shell.toast).toHaveText(RESET_UNKNOWN);
  expect(await browserKeys(storage)).toEqual(before);
});

test('closing and reopening the confirmation does not cut the wait of a 429 short', async ({
  shell,
  method,
  storage,
  api,
  page,
  pageIssues,
}) => {
  pageIssues.expectIssue(/status of 429/, 'the daily limit of the reset');
  api.reply(RESET, failure('too_many_requests', 429, { 'Retry-After': '3600' }));
  await page.clock.install();
  await shell.goto(urls.view('metodo'));
  const before = await browserKeys(storage);
  await confirmWithPassword(method, api);
  await expect(method.confirmReset()).toBeDisabled();

  await method.keepProgress().click();
  await method.resetProgress().click();
  await method.password.fill(E2E_PASSWORD);
  await expect(method.confirmReset()).toBeDisabled();
  await method.password.press('Enter');
  await page.waitForTimeout(AFTER_RELEASE_MS);
  expect(progressCalls(api)).toEqual([CONFIRM, READ, RESET]);
  expect(await browserKeys(storage)).toEqual(before);

  await page.clock.fastForward('01:00:01');
  await expect(method.confirmReset()).toBeEnabled();
  await method.confirmReset().click();
  await expect(shell.toast).toHaveText(RESET_DONE);
});
