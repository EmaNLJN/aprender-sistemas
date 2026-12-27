import { readFile } from 'node:fs/promises';
import { expect, test } from '../fixtures';
import { exerciseCount } from '../lib/built-curriculum';
import { frozenProgress } from '../lib/curriculum';
import { documentWasReloaded, markDocument } from '../lib/document-marker';
import { urls, type View } from '../lib/urls';

const VIEWS: View[] = [
  'recorrido',
  'campana',
  'sistemas',
  'atlas',
  'laboratorio',
  'biblioteca',
  'proyecto',
  'metodo',
];
const EXPORT_FILE = /^taller-progreso-\d{4}-\d{2}-\d{2}\.json$/;
const EXPORT_KEYS = [
  'version',
  'language',
  'completed',
  'lab',
  'campaign',
  'systems',
  'exportedAt',
];
const START = new Date('2026-10-28T08:00:00-03:00');
const PAUSE = new Date('2026-10-28T09:00:00-03:00');

test.describe('the sidebar', () => {
  test('marking the first step updates the route progress without reloading', async ({
    shell,
    page,
  }) => {
    await shell.goto(urls.view('recorrido'));
    await markDocument(page);

    await page
      .getByRole('checkbox', { name: /^Marcar como completado: / })
      .first()
      .check();

    await expect(shell.sidebarText('RECORRIDO GUIADO · RUST')).toBeVisible();
    await expect(shell.sidebarText('1 de 12')).toBeVisible();
    await expect(shell.sidebarText('8%')).toBeVisible();
    await expect(shell.progressBar).toHaveJSProperty('value', 1);
    await expect(shell.progressBar).toHaveJSProperty('max', 12);
    expect(await documentWasReloaded(page)).toBe(false);
  });

  test('the menu shows the counts of today', async ({ shell }) => {
    await shell.goto(urls.view('recorrido'));

    await expect(shell.menuLink('campana')).toHaveAccessibleName('Campaña 4');
    await expect(shell.menuLink('sistemas')).toHaveAccessibleName('Sistemas 25');
    const exercises = exerciseCount('rust') + exerciseCount('go');
    await expect(shell.menuLink('laboratorio')).toHaveAccessibleName(`Laboratorio ${exercises}`);
    await expect(shell.menuLink('biblioteca')).toHaveAccessibleName('Biblioteca 15');

    await shell.switchLanguage('go');
    await expect(shell.menuLink('campana')).toHaveAccessibleName('Campaña 4');
  });

  test('«Exportar mi progreso» downloads the copy of today from every view and announces it', async ({
    shell,
    storage,
    page,
  }) => {
    await storage.seed(frozenProgress);
    for (const view of VIEWS) {
      await shell.goto(urls.view(view));

      const [download] = await Promise.all([
        page.waitForEvent('download'),
        shell.exportButton.click(),
      ]);

      expect(download.suggestedFilename()).toMatch(EXPORT_FILE);
      const copy = JSON.parse(await readFile(await download.path(), 'utf8')) as object;
      expect(Object.keys(copy)).toEqual(expect.arrayContaining(EXPORT_KEYS));
      await expect(shell.toast).toHaveText('Copia de progreso exportada.');
    }
  });

  test('with the storage blocked, marking a step keeps the footer and the start notice', async ({
    shell,
    storage,
    page,
  }) => {
    await storage.block();
    await shell.goto(urls.view('recorrido'));
    await expect(shell.toast).toHaveText(
      'No se pudo leer o guardar el avance. Podés exportarlo al terminar.',
    );

    await page
      .getByRole('checkbox', { name: /^Marcar como completado: / })
      .first()
      .check();

    await expect(shell.saveStatus('Exportá para conservar tu avance')).toBeVisible();
    await expect(shell.sidebarText('1 de 12')).toBeVisible();
  });
});

test.describe('the toast', () => {
  test('a second notice replaces the first and stays 4.5 s from the second', async ({
    shell,
    page,
  }) => {
    await page.clock.install({ time: START });
    await shell.goto(urls.view('proyecto'));
    await page.clock.pauseAt(PAUSE);

    await shell.switchLanguage('go');
    await expect(shell.toast).toHaveText('Recorrido de Go. Tu otro avance sigue guardado.');
    await page.clock.runFor(3000);
    await shell.switchLanguage('rust');
    await expect(shell.toast).toHaveText('Recorrido de Rust. Tu otro avance sigue guardado.');
    await expect(shell.toast).toHaveClass(/\bvisible\b/);

    await page.clock.runFor(4400);
    await expect(shell.toast).toHaveClass(/\bvisible\b/);
    await page.clock.runFor(200);
    await expect(shell.toast).not.toHaveClass(/\bvisible\b/);
  });
});
