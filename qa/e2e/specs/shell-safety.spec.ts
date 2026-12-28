import type { ApiReply } from '../fixtures/api-double';
import { expect, test } from '../fixtures';
import { portionBody, portionHeaders } from '../lib/content-portions';
import { E2E_PASSWORD } from '../lib/method-files';
import { urls } from '../lib/urls';

const EXPORTED = 'Copia de progreso exportada.';
const RESET_DONE = 'Progreso reiniciado. Un nuevo comienzo.';
const RESET_REPLY: ApiReply = { status: 200, json: { epoch: 2, revision: 1 } };

interface BreakableGuide {
  tracks: { rust: { modules: { steps: unknown }[] } };
}

interface ToastWindow {
  __e2eToastWrites?: string[];
}

test('content that the shell cannot read ends in the error that offers to reload, with «Salir» at hand', async ({
  account,
  api,
  page,
  pageIssues,
}) => {
  pageIssues.expectIssue(/No se pudo/, 'the guide of this test');
  const guide = JSON.parse(portionBody('guide')) as BreakableGuide;
  guide.tracks.rust.modules[0].steps = [null];
  api.on('GET /api/guide', () => ({
    status: 200,
    headers: portionHeaders('guide', api.contentVersion),
    contentType: 'application/json',
    body: JSON.stringify(guide),
  }));

  await page.goto(urls.view('proyecto'));

  await expect(page.getByRole('heading', { name: 'No se pudo abrir el taller' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Recargar' })).toBeFocused();
  await account.open();
  await expect(account.button('Salir')).toBeVisible();
});

test('a boot that fails with the first page on screen shows the error instead of the page', async ({
  context,
  page,
  pageIssues,
}) => {
  pageIssues.expectIssue(/No se pudo iniciar el taller/, 'the listener that this test refuses');
  await context.addInitScript(() => {
    const listen = window.addEventListener.bind(window) as typeof window.addEventListener;
    window.addEventListener = ((type: string, listener: EventListener, options?: boolean) => {
      if (type === 'click') throw new Error('no listener for the links');
      listen(type, listener, options);
    }) as typeof window.addEventListener;
  });

  await page.goto(urls.view('proyecto'));

  await expect(page.getByRole('heading', { name: 'No se pudo abrir el taller' })).toBeVisible();
});

test('a page that fails as it leaves does not take the next one with it', async ({
  context,
  shell,
  method,
  page,
  pageIssues,
}) => {
  pageIssues.expectIssue(/No se pudo mostrar Método\./, 'the dialog of this test');
  await context.addInitScript(() => {
    HTMLDialogElement.prototype.close = () => {
      throw new Error('the dialog cannot close');
    };
  });
  await shell.goto(urls.view('recorrido'));
  await shell.openFromMenu('metodo');
  await method.resetProgress().click();
  await expect(method.confirmation).toBeVisible();

  await page.goBack();

  await expect(shell.heading('recorrido')).toBeVisible();
  await expect(shell.menuLink('recorrido')).toHaveAttribute('aria-current', 'page');
});

test('a jump of the history to the same view in another language takes the shell with it', async ({
  shell,
  page,
}) => {
  await shell.goto('/?lenguaje=rust#sistemas');
  await shell.openFromMenu('atlas');
  await expect(shell.heading('atlas')).toBeVisible();
  await shell.switchLanguage('go');
  await expect(shell.languageButton('go')).toHaveAttribute('aria-pressed', 'true');
  await shell.openFromMenu('sistemas');
  await expect(shell.heading('sistemas')).toBeVisible();

  await page.evaluate(() => history.go(-2));

  await expect(page).toHaveURL('/?lenguaje=rust#sistemas');
  await expect(shell.languageButton('rust')).toHaveAttribute('aria-pressed', 'true');
  await expect(shell.footerText('Tu recorrido de Rust')).toBeVisible();
  await expect(shell.body).toHaveAttribute('data-language', 'rust');
});

test('a notice equal to the previous one is written again, so it is announced again', async ({
  shell,
  page,
}) => {
  await shell.goto(urls.view('atlas'));
  await expect(shell.heading('atlas')).toBeVisible();
  await page.evaluate(() => {
    const writes: string[] = [];
    (window as ToastWindow).__e2eToastWrites = writes;
    const toast = document.getElementById('toast');
    if (toast === null) throw new Error('there is no #toast');
    new MutationObserver((records) => {
      for (const node of records.flatMap((record) => [...record.addedNodes]))
        writes.push(node.textContent ?? '');
    }).observe(toast, { childList: true, subtree: true });
  });

  await shell.exportButton.click();
  await expect(shell.toast).toHaveText(EXPORTED);
  await shell.exportButton.click();

  await expect
    .poll(() => page.evaluate(() => (window as ToastWindow).__e2eToastWrites))
    .toEqual([EXPORTED, EXPORTED]);
});

test('a reset that ends over another view gives the focus of the control it redrew to #main', async ({
  shell,
  method,
  api,
  page,
}) => {
  let release: () => void = () => undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  api.on('POST /api/progress/reset', async () => {
    await held;
    return RESET_REPLY;
  });
  await shell.goto(urls.view('recorrido'));
  await shell.openFromMenu('metodo');
  await method.resetProgress().click();
  await method.password.fill(E2E_PASSWORD);
  await method.confirmReset().click();
  await expect.poll(() => api.callsTo('POST /api/progress/reset')).toHaveLength(1);
  await page.goBack();
  await expect(shell.heading('recorrido')).toBeVisible();
  const control = shell.main.getByRole('button').first();
  await control.focus();
  await expect(control).toBeFocused();

  release();

  await expect(shell.toast).toHaveText(RESET_DONE);
  await expect(shell.main).toBeFocused();
});
