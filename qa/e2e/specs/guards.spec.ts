import { test } from '../fixtures';
import { urls } from '../lib/urls';

test.describe('the guards of the net', () => {
  test.fail('a console error fails the test', async ({ shell, page }) => {
    await shell.goto(urls.view('recorrido'));
    await page.evaluate(() => console.error('boom'));
  });

  test.fail('an uncaught exception of the page fails the test', async ({ shell, page }) => {
    await shell.goto(urls.view('recorrido'));
    const thrown = page.waitForEvent('pageerror');
    await page.evaluate(() =>
      setTimeout(() => {
        throw new Error('boom');
      }, 0),
    );
    await thrown;
  });

  test.fail(
    'a request to a public host without a double fails the test',
    async ({ shell, page, pageIssues }) => {
      pageIssues.expectIssue(/ERR_BLOCKED_BY_CLIENT/, 'la red estricta aborta el pedido');
      await shell.goto(urls.view('recorrido'));
      await page.evaluate(() =>
        fetch('https://example.com/').then(
          () => undefined,
          () => undefined,
        ),
      );
    },
  );

  test.fail(
    'a request to /api/ without a double fails the test',
    async ({ shell, page, pageIssues }) => {
      pageIssues.expectIssue(
        /status of 404/,
        'el doble de la API responde 404 a una ruta que no conoce',
      );
      await shell.goto(urls.view('recorrido'));
      await page.evaluate(() => fetch('/api/nada-por-aca').then(() => undefined));
    },
  );

  test('an expected issue that never happens fails the test', async ({ shell, pageIssues }) => {
    test.fail();
    await shell.goto(urls.view('recorrido'));
    pageIssues.expectIssue(/never happens/, 'se espera un error que no ocurre');
  });
});
