import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../fixtures';
import type { ApiReply } from '../fixtures/api-double';
import { STUDENT, errorBody } from '../lib/api-contract';
import { frozenProgress } from '../lib/curriculum';
import { documentWasReloaded, markDocument } from '../lib/document-marker';
import { FROZEN_EXPORTS } from '../lib/method-files';
import {
  IMPORTED_REPLY,
  NEEDS_CONFIRMATION,
  NEEDS_CONFIRMATION_MESSAGE,
} from '../lib/progress-import';
import { urls } from '../lib/urls';
import { ProgressQuestionPage } from '../pages/progress-question';

const SUMMARY =
  'Este navegador tiene progreso guardado sin cuenta: 9 ejercicios resueltos. La última ejecución fue el 3 de octubre de 2026. Si es tuyo, lo sumamos a tu cuenta. Si no, queda como está.';
const CONFIRM =
  'Antes de sumarlo necesitamos que lo confirmes. Si este progreso es tuyo, lo sumamos a tu cuenta. Si no, queda como está.';
const CONFIRM_FILE =
  'Antes de sumarlo necesitamos que lo confirmes. Si este progreso es tuyo, lo sumamos a tu cuenta. Si no, no se importa.';
const DONE = 'Listo: sumamos este progreso a tu cuenta.';
const WRITTEN =
  'Guardamos 11 ejercicios, 11 borradores, 11 intentos, 9 sellos de campaña, 1 punto de control de campaña, 1 taller, 3 objetivos de taller, 1 paso de taller, 4 marcas del recorrido, 1 respuesta del recorrido, 1 nota y 1 preferencia.';
const ASKED_AGAIN = 'Te lo volvemos a preguntar la próxima vez que abras el taller.';
const IMPORTED = 'Copia importada y combinada con el progreso de tu cuenta.';
const PASSWORD = 'una frase larga para el taller';
const V1_KEYS = Object.keys(frozenProgress);
const ARCHIVE = `taller-v1-importado:${STUDENT.id}`;

interface ImportBody {
  source: string;
  confirm: boolean;
  epoch: number;
  importId: string;
}

interface Failure {
  readonly name: string;
  readonly status: number;
  readonly reply: ApiReply;
  readonly notice: string;
}

const FAILURES: readonly Failure[] = [
  {
    name: 'a 422 with paths',
    status: 422,
    reply: {
      status: 422,
      json: errorBody('validation_failed', {
        'normalized.lab.records.rust-02.reviewAt': ['La fecha no es válida.'],
      }),
    },
    notice: 'No se pudo importar: Hay datos que corregir.',
  },
  {
    name: 'the 413 of Nginx, which is not JSON',
    status: 413,
    reply: {
      status: 413,
      contentType: 'text/html',
      body: '<html><body><h1>413 Request Entity Too Large</h1></body></html>',
    },
    notice: 'No se pudo importar: el archivo es demasiado grande para el taller.',
  },
  {
    name: 'a 500',
    status: 500,
    reply: { status: 500, json: errorBody('server_error') },
    notice: 'No se pudo importar: el taller no responde. Probá de nuevo más tarde.',
  },
  {
    name: 'a 401',
    status: 401,
    reply: { status: 401, json: errorBody('unauthenticated') },
    notice: 'Tu sesión venció: recargá la página para ingresar y volvé a importar la copia.',
  },
  {
    name: 'a 429',
    status: 429,
    reply: {
      status: 429,
      headers: { 'Retry-After': '3600' },
      json: errorBody('too_many_requests'),
    },
    notice: 'No se pudo importar: Demasiados intentos. Esperá un momento antes de volver a probar.',
  },
];

function outsideSpace(snapshot: Record<string, string>, space: string): Record<string, string> {
  return Object.fromEntries(Object.entries(snapshot).filter(([key]) => !key.startsWith(space)));
}

function writesOutsideSpace(writes: readonly string[], space: string): string[] {
  return writes.filter((write) => !write.split(' ')[1]?.startsWith(space));
}

async function sidewaysScroll(region: Locator): Promise<number> {
  return region.evaluate((element) => element.scrollWidth - element.clientWidth);
}

function bodies(calls: readonly { body: unknown }[]): ImportBody[] {
  return calls.map((call) => call.body as ImportBody);
}

async function tabTo(page: Page, target: Locator): Promise<void> {
  for (let step = 0; step < 6; step += 1) {
    if (await target.evaluate((element) => element === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  await expect(target).toBeFocused();
}

test.use({ timezoneId: 'America/Argentina/Buenos_Aires' });

test.describe('«¿Este progreso es tuyo?» with the v1 of the browser', () => {
  test.beforeEach(async ({ storage }) => {
    await storage.seedRaw(frozenProgress);
  });

  test('asks with the summary and writes nothing before the answer (FR-064, SC-010)', async ({
    shell,
    progressQuestion,
    storage,
    api,
  }) => {
    await storage.watchWrites();
    await shell.goto(urls.view('proyecto'));
    await expect(progressQuestion.dialog).toContainText(SUMMARY);
    await expect(progressQuestion.title()).toBeFocused();
    expect(writesOutsideSpace(await storage.rawWrites(), storage.spaceKey(''))).toEqual([]);
    expect(outsideSpace(await storage.rawSnapshot(), storage.spaceKey(''))).toEqual(frozenProgress);
    expect(api.callsTo('POST /api/progress/import')).toEqual([]);
  });

  test('«No es mío» imports nothing, leaves the keys and holds for the visit', async ({
    shell,
    progressQuestion,
    storage,
    api,
    page,
    otherTab,
  }) => {
    await shell.goto(urls.view('proyecto'));
    await progressQuestion.button('No es mío').click();
    await expect(progressQuestion.dialog).toHaveCount(0);
    expect(api.callsTo('POST /api/progress/import')).toEqual([]);
    expect(outsideSpace(await storage.rawSnapshot(), storage.spaceKey(''))).toEqual(frozenProgress);
    await page.reload();
    await expect(shell.heading('proyecto')).toBeVisible();
    await expect(progressQuestion.dialog).toHaveCount(0);

    // Another visit asks again.
    await otherTab.page.goto(urls.view('proyecto'));
    await expect(new ProgressQuestionPage(otherTab.page).dialog).toContainText(SUMMARY);
  });

  test('Esc answers «No es mío»', async ({ shell, progressQuestion, api, page }) => {
    await shell.goto(urls.view('proyecto'));
    await expect(progressQuestion.title()).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(progressQuestion.dialog).toHaveCount(0);
    expect(api.callsTo('POST /api/progress/import')).toEqual([]);
  });

  test('«Sí, es mío» waits, shows the report, archives the v1 keys and reloads on «Entendido» (FR-065)', async ({
    shell,
    progressQuestion,
    storage,
    api,
    page,
  }) => {
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    api.on('POST /api/progress/import', async () => {
      await held;
      return IMPORTED_REPLY;
    });
    await shell.goto(urls.view('proyecto'));
    await progressQuestion.button('Sí, es mío').click();
    await expect(progressQuestion.status()).toHaveText('Sumando tu progreso…');
    await expect(progressQuestion.status()).toBeFocused();
    release();
    await expect(progressQuestion.status()).toContainText(DONE);
    await expect(progressQuestion.status()).toBeFocused();
    await expect(progressQuestion.status()).toContainText(WRITTEN);
    await expect(progressQuestion.status()).toContainText(
      'lab.records.rust-02.reviewAt: la fecha está fuera de rango',
    );
    await expect(progressQuestion.status()).toContainText(
      'lab.records.rust-06.reflection: tu cuenta tenía un valor más nuevo',
    );
    const [call] = api.callsTo('POST /api/progress/import');
    expect(call?.user).toBe(String(STUDENT.id));
    expect(call?.body).toMatchObject({ source: 'storage', confirm: false, epoch: 1 });
    const snapshot = await storage.rawSnapshot();
    expect(V1_KEYS.filter((key) => key in snapshot)).toEqual([]);
    expect(snapshot[ARCHIVE]).toBeDefined();
    await markDocument(page);
    await Promise.all([page.waitForEvent('load'), progressQuestion.button('Entendido').click()]);
    expect(await documentWasReloaded(page)).toBe(true);
  });

  test('asks again without the reason on import_needs_confirmation and resends with confirm (FR-065)', async ({
    shell,
    progressQuestion,
    api,
    pageIssues,
  }) => {
    pageIssues.expectIssue(/status of 409/, 'the import asks for a confirmation');
    api.reply('POST /api/progress/import', NEEDS_CONFIRMATION, IMPORTED_REPLY);
    await shell.goto(urls.view('proyecto'));
    await progressQuestion.button('Sí, es mío').click();
    await expect(progressQuestion.dialog).toContainText(CONFIRM);
    await expect(progressQuestion.title()).toBeFocused();
    await expect(progressQuestion.dialog).not.toContainText(NEEDS_CONFIRMATION_MESSAGE);
    await progressQuestion.button('Sí, confirmo que es mío').click();
    await expect(progressQuestion.status()).toContainText(DONE);
    const sent = bodies(api.callsTo('POST /api/progress/import'));
    expect(sent.map((body) => body.confirm)).toEqual([false, true]);
    expect(sent[1]?.importId).toBe(sent[0]?.importId);
  });

  test('closes without importing when the second answer is no', async ({
    shell,
    progressQuestion,
    storage,
    api,
    pageIssues,
  }) => {
    pageIssues.expectIssue(/status of 409/, 'the import asks for a confirmation');
    api.reply('POST /api/progress/import', NEEDS_CONFIRMATION);
    await shell.goto(urls.view('proyecto'));
    await progressQuestion.button('Sí, es mío').click();
    await expect(progressQuestion.button('Sí, confirmo que es mío')).toBeVisible();
    await progressQuestion.button('No es mío').click();
    await expect(progressQuestion.dialog).toHaveCount(0);
    expect(api.callsTo('POST /api/progress/import')).toHaveLength(1);
    expect(outsideSpace(await storage.rawSnapshot(), storage.spaceKey(''))).toEqual(frozenProgress);
  });

  for (const failure of FAILURES) {
    test(`says what to do after ${failure.name}, and keeps the v1 keys`, async ({
      shell,
      progressQuestion,
      storage,
      api,
      pageIssues,
    }) => {
      pageIssues.expectIssue(new RegExp(`status of ${failure.status}`), failure.name);
      api.reply('POST /api/progress/import', failure.reply);
      await shell.goto(urls.view('proyecto'));
      await progressQuestion.button('Sí, es mío').click();
      await expect(progressQuestion.alert()).toContainText(failure.notice);
      await expect(progressQuestion.alert()).toContainText(ASKED_AGAIN);
      await expect(progressQuestion.alert()).toBeFocused();
      expect(await storage.rawSnapshot()).toMatchObject(frozenProgress);
      await progressQuestion.button('Entendido').click();
      await expect(progressQuestion.dialog).toHaveCount(0);
    });
  }

  test('leaves a 409 account_mismatch to the dialog of the other account, and keeps the v1 keys', async ({
    shell,
    progressQuestion,
    storage,
    api,
    pageIssues,
  }) => {
    pageIssues.expectIssue(/status of 409/, 'a 409 account_mismatch');
    api.reply('POST /api/progress/import', { status: 409, json: errorBody('account_mismatch') });
    await shell.goto(urls.view('proyecto'));
    await progressQuestion.button('Sí, es mío').click();
    await expect(shell.mismatchDialog).toBeVisible();
    expect(await storage.rawSnapshot()).toMatchObject(frozenProgress);
  });

  test('renews the page token on a 419 and imports on the retry', async ({
    shell,
    progressQuestion,
    api,
    pageIssues,
  }) => {
    pageIssues.expectIssue(/status of 419/, 'the page token expired once');
    api.reply(
      'POST /api/progress/import',
      { status: 419, json: errorBody('csrf_token_mismatch') },
      IMPORTED_REPLY,
    );
    await shell.goto(urls.view('proyecto'));
    await progressQuestion.button('Sí, es mío').click();
    await expect(progressQuestion.status()).toContainText(DONE);
    expect(api.callsTo('POST /api/progress/import')).toHaveLength(2);
  });

  test.describe('at 320 px', () => {
    test.use({ viewport: { width: 320, height: 760 } });

    test('takes the whole screen and «No es mío» is within reach of the keyboard', async ({
      shell,
      progressQuestion,
      api,
      page,
    }) => {
      await shell.goto(urls.view('proyecto'));
      await expect(progressQuestion.title()).toBeFocused();
      expect(await progressQuestion.dialog.boundingBox()).toEqual({
        x: 0,
        y: 0,
        width: 320,
        height: 760,
      });
      expect(await sidewaysScroll(progressQuestion.dialog)).toBeLessThanOrEqual(0);
      await tabTo(page, progressQuestion.button('No es mío'));
      await page.keyboard.press('Enter');
      await expect(progressQuestion.dialog).toHaveCount(0);
      expect(api.callsTo('POST /api/progress/import')).toEqual([]);
    });

    test('imports and closes the report with the keyboard alone, without sideways scrolling', async ({
      shell,
      progressQuestion,
      api,
      page,
    }) => {
      api.reply('POST /api/progress/import', IMPORTED_REPLY);
      await shell.goto(urls.view('proyecto'));
      await expect(progressQuestion.title()).toBeFocused();
      await tabTo(page, progressQuestion.button('Sí, es mío'));
      await page.keyboard.press('Enter');
      await expect(progressQuestion.status()).toContainText(DONE);
      expect(await sidewaysScroll(progressQuestion.dialog)).toBeLessThanOrEqual(0);
      await tabTo(page, progressQuestion.button('Entendido'));
      await markDocument(page);
      await Promise.all([page.waitForEvent('load'), page.keyboard.press('Enter')]);
      expect(await documentWasReloaded(page)).toBe(true);
    });
  });

  test.describe('after signing in', () => {
    test.use({ sessionAccount: null });

    test('asks once the boot goes on after the sign-in (FR-064)', async ({
      access,
      progressQuestion,
      page,
    }) => {
      await page.goto(urls.view('proyecto'));
      await access.signIn(STUDENT.email, PASSWORD);
      await expect(progressQuestion.dialog).toContainText(SUMMARY);
    });
  });
});

test.describe('a copy imported from Método', () => {
  test('asks again with the chosen copy on import_needs_confirmation, and Método says the result', async ({
    shell,
    method,
    progressQuestion,
    api,
    pageIssues,
  }) => {
    pageIssues.expectIssue(/status of 409/, 'the import asks for a confirmation');
    api.reply('POST /api/progress/import', NEEDS_CONFIRMATION, IMPORTED_REPLY);
    await shell.goto(urls.view('metodo'));
    await method.importFile(FROZEN_EXPORTS.master2a278ad);
    await expect(progressQuestion.dialog).toContainText(CONFIRM_FILE);
    await progressQuestion.button('Sí, confirmo que es mío').click();
    await expect(progressQuestion.dialog).toHaveCount(0);
    await expect(shell.toast).toHaveText(IMPORTED);
    expect(
      bodies(api.callsTo('POST /api/progress/import')).map(({ source, confirm }) => ({
        source,
        confirm,
      })),
    ).toEqual([
      { source: 'export', confirm: false },
      { source: 'export', confirm: true },
    ]);
  });
});
