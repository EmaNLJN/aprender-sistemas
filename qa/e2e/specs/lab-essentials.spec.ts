import { expect, test } from '../fixtures';
import { diyIds, essentialsIds } from '../lib/built-curriculum';
import type { ExerciseUnderTest } from '../lib/compiler-results';
import { curriculumIds, type Language } from '../lib/curriculum';
import { LAB_KEY } from '../lib/lab-storage';
import { urls } from '../lib/urls';

const title = (id: string) => curriculumIds.exercises[id].title;
const firstOf = (language: Language): ExerciseUnderTest => ({
  id: essentialsIds(language)[0],
  language,
  testIds: ['t1', 't2', 't3'],
});
const lastOf = (language: Language) => essentialsIds(language).at(-1) as string;

test.describe('Essentials in the lab', () => {
  test('Essentials is a level of its own, with every Essentials exercise but the DIY ones, and its topics and exercises count from 01', async ({
    shell,
    lab,
    page,
  }) => {
    const count = essentialsIds('rust').length - diyIds('rust').length;
    await shell.goto(urls.view('laboratorio'));

    await lab.levelButton('Esenciales').click();

    await expect(lab.levelButton('Esenciales')).toHaveAttribute('aria-pressed', 'true');
    await expect(lab.filterStatus()).toHaveText(`${count} desafíos visibles.`);
    await expect(lab.exerciseNodes()).toHaveCount(count);
    await expect(page.locator('.lab-map-topic-number').first()).toHaveText('01');
    await expect(lab.exerciseNodes().first()).toHaveText('01');
    await expect(lab.exerciseNodes().last()).toHaveText(String(count).padStart(2, '0'));
  });

  test('the start opens the first Essentials exercise, which is solved and shows ✓ after a reload', async ({
    shell,
    lab,
    compiler,
    page,
  }) => {
    const first = firstOf('rust');
    await compiler.answer(first, 'passed');
    await shell.goto(urls.view('laboratorio'));
    await lab.startButton().click();
    await expect(lab.exerciseTitle()).toHaveText(title(first.id));

    await lab.tab('code').click();
    await lab.runCode();
    await expect(lab.reviewHeading()).toHaveText('La idea funciona en estos casos.');

    await page.reload();
    await shell.goto(urls.view('laboratorio'));
    await expect(lab.exerciseNode(`Resuelto. ${title(first.id)}`)).toHaveText('✓');
  });

  for (const language of ['rust', 'go'] as const) {
    test(`the first Essentials exercise of ${language} keeps its solved record after a reload`, async ({
      shell,
      lab,
      compiler,
      page,
      storage,
    }) => {
      const first = firstOf(language);
      await compiler.answer(first, 'passed');
      await shell.goto(urls.exercise(first.id, 'code'));
      await lab.runCode();
      await expect(lab.reviewHeading()).toHaveText('La idea funciona en estos casos.');

      await page.reload();

      const stored = JSON.parse((await storage.snapshot())[LAB_KEY]);
      expect(stored.records[first.id].solvedAt).toEqual(expect.any(Number));
    });
  }

  test('rust-01 now has a previous exercise, the last Essentials one', async ({ shell, lab }) => {
    await shell.goto(urls.exercise('rust-01', 'learn'));

    await expect(lab.previousButton()).toBeEnabled();
    await lab.previousButton().click();
    await expect(lab.exerciseTitle()).toHaveText(title(lastOf('rust')));
  });
});
