import { expect, test } from '../fixtures';
import { frozenProgress } from '../lib/curriculum';
import { mountsSinceStart, startCountingMounts, watchMainMounts } from '../lib/main-mounts';
import { urls } from '../lib/urls';

const ROUTE_WRITE = 'set taller-learning-v1';
const GO_WORLD = 'go-world-1';
const GO_WORLD_TITLE = 'La estación del rover';

test.describe('the language switch', () => {
  test('the other language saves the route once, remounts the page, announces it and themes the body', async ({
    context,
    shell,
    storage,
    page,
  }) => {
    await watchMainMounts(context);
    await storage.watchWrites();
    await shell.goto(urls.view('proyecto'));
    await expect(shell.heading('proyecto')).toBeVisible();
    await startCountingMounts(page);

    await shell.switchLanguage('go');

    await expect(shell.languageButton('go')).toHaveAttribute('aria-pressed', 'true');
    await expect(shell.languageButton('rust')).toHaveAttribute('aria-pressed', 'false');
    await expect(shell.toast).toHaveText('Recorrido de Go. Tu otro avance sigue guardado.');
    await expect(shell.body).toHaveAttribute('data-language', 'go');
    expect(await storage.writes()).toEqual([ROUTE_WRITE]);
    expect(await mountsSinceStart(page)).toBe(1);
  });

  test('the active language writes nothing, announces nothing and mounts nothing', async ({
    context,
    shell,
    storage,
    page,
  }) => {
    await watchMainMounts(context);
    await storage.watchWrites();
    await shell.goto(urls.view('recorrido'));
    await expect(shell.heading('recorrido')).toBeVisible();
    await startCountingMounts(page);

    await shell.switchLanguage('rust');

    expect(await mountsSinceStart(page)).toBe(0);
    expect(await storage.writes()).toEqual([]);
    await expect(shell.toast).toHaveText('');
  });
});

test.describe('the language of a link', () => {
  test('KNOWN DEFECT (kept): a lab link in the other language switches it in memory and does not save it', async ({
    shell,
    storage,
  }) => {
    await storage.seed(frozenProgress);
    await storage.watchWrites();

    await shell.goto(urls.exercise('rust-02', 'learn'));

    await expect(shell.languageButton('rust')).toHaveAttribute('aria-pressed', 'true');
    expect(await storage.writes()).not.toContain(ROUTE_WRITE);
    await shell.goto(urls.view('recorrido'));
    await expect(shell.languageButton('go')).toHaveAttribute('aria-pressed', 'true');
  });

  test('a world in the query sets its language on a hash navigation', async ({
    shell,
    campaign,
  }) => {
    await shell.goto(`/?mundo=${GO_WORLD}#biblioteca`);
    await expect(shell.languageButton('rust')).toHaveAttribute('aria-pressed', 'true');

    await shell.openFromMenu('campana');

    await expect(shell.languageButton('go')).toHaveAttribute('aria-pressed', 'true');
    await expect(campaign.world(GO_WORLD_TITLE)).toBeVisible();
  });

  test('a language in the query sets it on a hash navigation to Sistemas', async ({ shell }) => {
    await shell.goto('/?lenguaje=go#proyecto');
    await expect(shell.languageButton('rust')).toHaveAttribute('aria-pressed', 'true');

    await shell.openFromMenu('sistemas');

    await expect(shell.languageButton('go')).toHaveAttribute('aria-pressed', 'true');
    await expect(shell.heading('sistemas')).toBeVisible();
  });
});
