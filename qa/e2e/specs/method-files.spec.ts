import { readFileSync } from 'node:fs';
import { expect, test } from '../fixtures';
import { frozenProgress } from '../lib/curriculum';
import { serveImportOf } from '../lib/progress-import';
import {
  FROZEN_EXPORTS,
  brokenJsonFile,
  downloadedText,
  oversizedFile,
  version2File,
} from '../lib/method-files';
import { urls } from '../lib/urls';

const EXPORTED_AT = '2026-03-04T05:06:07.000Z';
const IMPORTED = 'Copia importada y combinada con el progreso de tu cuenta.';
const CAMPAIGN_BACKUP = 'taller-campaign-v1:respaldo';
const IMPORT = 'POST /api/progress/import';

function readCopy<T>(path: string): T {
  return JSON.parse(readFileSync(path, 'utf8')) as T;
}

// The export holds the lab and the campaign as the app normalizes them, not as they are stored:
// the frozen d0e1b49 export already has that form for this same progress.
function seededExportText(): string {
  const normalized = readCopy<{ lab: unknown; campaign: unknown }>(FROZEN_EXPORTS.d0e1b49);
  const exported = {
    ...(JSON.parse(frozenProgress['taller-learning-v1']) as Record<string, unknown>),
    lab: normalized.lab,
    campaign: normalized.campaign,
    systems: JSON.parse(frozenProgress['taller-systems-v1']) as unknown,
    exportedAt: EXPORTED_AT,
  };
  return JSON.stringify(exported, null, 2);
}

function frozenLabIds(file: string): string[] {
  const copy = readCopy<{ lab: { records: Record<string, unknown> } }>(file);
  return Object.keys(copy.lab.records);
}

test.describe('exporting', () => {
  test.beforeEach(async ({ page, storage }) => {
    await page.clock.setFixedTime(EXPORTED_AT);
    await storage.seed(frozenProgress);
    await storage.watchWrites();
  });

  test('from the page downloads the seeded progress, with two spaces and the keys in order, without writing', async ({
    shell,
    method,
    storage,
  }) => {
    await shell.goto(urls.view('metodo'));
    const download = await method.exportFromPage();
    expect(download.suggestedFilename()).toBe('taller-progreso-2026-03-04.json');
    expect(await downloadedText(download)).toBe(seededExportText());
    await expect(shell.toast).toHaveText('Copia de progreso exportada.');
    expect(await storage.writes()).toEqual([]);
  });

  test('from the sidebar on the route view downloads the same bytes', async ({ shell, method }) => {
    await shell.goto(urls.view('recorrido'));
    const download = await method.exportFromSidebar();
    expect(download.suggestedFilename()).toBe('taller-progreso-2026-03-04.json');
    expect(await downloadedText(download)).toBe(seededExportText());
    await expect(shell.toast).toHaveText('Copia de progreso exportada.');
  });
});

test.describe('importing', () => {
  for (const [name, file] of Object.entries(FROZEN_EXPORTS)) {
    test(`combines the frozen export of ${name} into an empty browser`, async ({
      shell,
      method,
      storage,
      api,
      page,
    }) => {
      const text = readFileSync(file, 'utf8');
      serveImportOf(api, text);
      await shell.goto(urls.view('metodo'));
      await method.importFile(file);
      await expect(shell.toast).toHaveText(IMPORTED);
      await expect(method.journalHeading('Rust')).toBeVisible();
      await expect(method.learnedNote).toHaveValue('Entendí ownership con un ejemplo propio.');
      await expect(page.locator('#sidebar-completed')).toHaveText('2 de 12');
      const stored = await storage.snapshot();
      const route = JSON.parse(stored['taller-learning-v1'] ?? 'null') as { completed: string[] };
      expect(route.completed).toEqual(['rust-first-session', 'rust-ownership']);
      const lab = JSON.parse(stored['taller-laboratorio-v1'] ?? 'null') as {
        records: Record<string, unknown>;
      };
      // The records arrive as the rows of the server, which come ordered by exercise (http.md §5).
      expect(Object.keys(lab.records)).toEqual(frozenLabIds(file).toSorted());
      expect(api.callsTo(IMPORT).map((call) => call.body)).toEqual([
        expect.objectContaining({ source: 'export', format: 2, epoch: 1, raw: text }),
      ]);
    });
  }

  test('empties the picker so that the same file imports again', async ({
    shell,
    method,
    storage,
    api,
    page,
  }) => {
    serveImportOf(api, readFileSync(FROZEN_EXPORTS.d0e1b49, 'utf8'));
    await storage.watchWrites();
    await shell.goto(urls.view('metodo'));
    await method.importFile(FROZEN_EXPORTS.d0e1b49);
    await expect(shell.toast).toHaveText(IMPORTED);
    await expect(page.locator('#import-file')).toHaveValue('');
    await method.importFile(FROZEN_EXPORTS.d0e1b49);
    await expect.poll(() => api.callsTo(IMPORT).length).toBe(2);
    await expect(shell.toast).toHaveText(IMPORTED);
    const space = storage.spaceKey('');
    expect((await storage.rawWrites()).filter((write) => !write.includes(` ${space}`))).toEqual([]);
  });

  for (const [name, file, notice] of [
    ['a broken JSON', brokenJsonFile(), 'No se pudo importar: el archivo no contiene JSON válido.'],
    [
      'a file over 10 MB',
      oversizedFile(),
      'No se pudo importar: El archivo supera el tamaño permitido (10 MB).',
    ],
    ['a version 2 copy', version2File(), 'No se pudo importar: Formato de progreso no compatible.'],
  ] as const) {
    test(`rejects ${name} without writing`, async ({ shell, method, storage }) => {
      await storage.watchWrites();
      await shell.goto(urls.view('metodo'));
      await method.importFile(file);
      await expect(shell.toast).toHaveText(notice);
      expect(await storage.writes()).toEqual([]);
    });
  }
});

test.describe('the backups', () => {
  test('lists an unreadable campaign before «Tu progreso te pertenece» and downloads its exact text', async ({
    shell,
    method,
    storage,
    page,
  }) => {
    await storage.seed({ 'taller-campaign-v1': '{roto' });
    await storage.watchWrites();
    await shell.goto(urls.view('metodo'));
    await expect(method.backupItem(CAMPAIGN_BACKUP)).toContainText(
      `campaña · ${CAMPAIGN_BACKUP} · 0.0 KB`,
    );
    const headings = await page.getByRole('heading', { level: 2 }).allTextContents();
    expect(headings.indexOf('Respaldos de seguridad.')).toBeLessThan(
      headings.indexOf('Tu progreso te pertenece.'),
    );
    const writesBefore = (await storage.writes()).length;
    const download = page.waitForEvent('download');
    await method.downloadBackup('campaña', CAMPAIGN_BACKUP).click();
    expect((await download).suggestedFilename()).toBe('taller-campaign-v1-respaldo.json');
    expect(await downloadedText(await download)).toBe('{roto');
    await expect(shell.toast).toHaveText('Respaldo descargado.');
    expect(await storage.writes()).toHaveLength(writesBefore);
  });

  test('downloads the current text of a slot that changed after drawing', async ({
    shell,
    method,
    storage,
    page,
  }) => {
    await storage.seed({ 'taller-campaign-v1': '{roto' });
    await shell.goto(urls.view('metodo'));
    await expect(method.backupItem(CAMPAIGN_BACKUP)).toBeVisible();
    await page.evaluate(
      (key) => localStorage.setItem(key, '{"cambió":true}'),
      storage.spaceKey(CAMPAIGN_BACKUP),
    );
    const download = page.waitForEvent('download');
    await method.downloadBackup('campaña', CAMPAIGN_BACKUP).click();
    expect(await downloadedText(await download)).toBe('{"cambió":true}');
  });

  test('KNOWN DEFECT: the backup size counts characters, not bytes', async ({
    shell,
    method,
    storage,
  }) => {
    await storage.seed({
      'taller-campaign-v1': JSON.stringify({ version: 2, nota: 'ñ'.repeat(2000) }),
    });
    await shell.goto(urls.view('metodo'));
    await expect(method.backupItem(CAMPAIGN_BACKUP)).toContainText(`${CAMPAIGN_BACKUP} · 2.0 KB`);
  });

  test('does not show the panel without slots', async ({ shell, page }) => {
    await shell.goto(urls.view('metodo'));
    await expect(page.getByRole('heading', { name: 'Tu progreso te pertenece.' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Respaldos de seguridad.' })).toHaveCount(0);
  });
});

test('opening, copying, exporting, opening and cancelling the confirmation and navigating write nothing', async ({
  shell,
  method,
  storage,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await storage.seed(frozenProgress);
  await storage.watchWrites();
  await shell.goto(urls.view('metodo'));
  await expect(shell.toast).toHaveText('');
  await method.button('Copiar pedido para mi tutor').click();
  await method.exportFromPage();
  await method.resetProgress().click();
  await method.keepProgress().click();
  await shell.openFromMenu('recorrido');
  await shell.openFromMenu('metodo');
  await expect(method.journalHeading('Go')).toBeVisible();
  expect(await storage.writes()).toEqual([]);
  const keys = Object.keys(await storage.snapshot());
  expect(keys.filter((key) => key.includes(':respaldo'))).toEqual([]);
});
