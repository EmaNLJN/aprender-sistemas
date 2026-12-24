import { expect, test } from '../fixtures';
import { frozenProgress } from '../lib/curriculum';
import { urls } from '../lib/urls';
import type { MethodPage } from '../pages/method';

const RESET_DONE = 'Progreso reiniciado. Un nuevo comienzo.';
const BLANK_LAB = { version: 1, records: {}, selected: { rust: null, go: null } };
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

// Tab can leave the document for the browser chrome; it never reaches the page behind the modal.
function focusPlace(method: MethodPage): Promise<'confirmation' | 'outside the document' | 'page'> {
  return method.page.evaluate(() => {
    if (document.getElementById('confirm-dialog')?.contains(document.activeElement))
      return 'confirmation';
    return document.activeElement === document.body && !document.hasFocus()
      ? 'outside the document'
      : 'page';
  });
}

test.describe('the confirmation', () => {
  test('opens as a modal named «¿Borrar tu progreso?» and focuses its first button', async ({
    shell,
    method,
  }) => {
    await shell.goto(urls.view('metodo'));
    await method.resetProgress().click();
    await expect(method.confirmation).toBeVisible();
    await expect(method.confirmation).toContainText(
      'Se borrarán los pasos, favoritos, notas, campaña, talleres de Sistemas y ejercicios del laboratorio de ambos lenguajes en este navegador. Podés exportarlos antes.',
    );
    await expect(method.keepProgress()).toBeFocused();
  });

  for (const [how, close] of [
    ['«Conservar mi avance»', (method: MethodPage) => method.keepProgress().click()],
    ['Esc', (method: MethodPage) => method.page.keyboard.press('Escape')],
  ] as const) {
    test(`closes with ${how}, writes nothing and gives the focus back to «Borrar mi progreso»`, async ({
      shell,
      method,
      storage,
    }) => {
      await storage.watchWrites();
      await shell.goto(urls.view('metodo'));
      await method.resetProgress().click();
      await close(method);
      await expect(method.confirmation).toBeHidden();
      await expect(method.resetProgress()).toBeFocused();
      expect(await storage.writes()).toEqual([]);
    });
  }

  test('keeps Tab and Shift+Tab inside and does not close on a backdrop click', async ({
    shell,
    method,
    page,
  }) => {
    await shell.goto(urls.view('metodo'));
    await method.resetProgress().click();
    const places: string[] = [];
    for (const key of ['Tab', 'Tab', 'Tab', 'Shift+Tab', 'Shift+Tab', 'Shift+Tab']) {
      await page.keyboard.press(key);
      places.push(await focusPlace(method));
    }
    expect(places).not.toContain('page');
    expect(places).toContain('confirmation');
    await page.mouse.click(5, 5);
    await expect(method.confirmation).toBeVisible();
  });
});

test.describe('Borrar todo', () => {
  test('KNOWN DEFECT: deletes the progress and its backups, writes the lab and the route back blank and returns to Rust', async ({
    shell,
    method,
    storage,
    page,
  }) => {
    await storage.seed({ ...frozenProgress, 'taller-campaign-v1': '{roto' });
    await shell.goto(urls.view('metodo'));
    await expect(method.backupItem('taller-campaign-v1:respaldo')).toBeVisible();
    await method.resetProgress().click();
    await method.confirmReset().click();
    await expect(shell.toast).toHaveText(RESET_DONE);
    const stored = await storage.snapshot();
    const deleted = ['taller-campaign-v1', 'taller-systems-v1'];
    expect(
      Object.keys(stored).filter((key) => deleted.includes(key) || key.includes(':respaldo')),
    ).toEqual([]);
    expect(JSON.parse(stored['taller-laboratorio-v1'] ?? 'null')).toEqual(BLANK_LAB);
    expect(JSON.parse(stored['taller-learning-v1'] ?? 'null')).toEqual(BLANK_ROUTE);
    await expect(method.journalHeading('Rust')).toBeVisible();
    await expect(method.learnedNote).toHaveValue('');
    await expect(page.getByRole('heading', { name: 'Respaldos de seguridad.' })).toHaveCount(0);
    await expect(page.locator('#sidebar-language')).toHaveText('RUST');
    await expect(page.locator('#sidebar-completed')).toHaveText('0 de 12');
    await expect(page.locator('body')).toHaveAttribute('data-language', 'rust');
  });

  test('KNOWN DEFECT: with the storage blocked it still announces success', async ({
    shell,
    method,
    storage,
  }) => {
    await storage.block();
    await shell.goto(urls.view('metodo'));
    await method.resetProgress().click();
    await method.confirmReset().click();
    await expect(shell.toast).toHaveText(RESET_DONE);
  });
});
