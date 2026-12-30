import { expect, test } from '../fixtures';
import { builtEssential } from '../lib/built-curriculum';
import { RUN_NONCE, type ExerciseUnderTest } from '../lib/compiler-results';
import { urls } from '../lib/urls';

const CHALLENGE = builtEssential('rust-403');
const UNDER_TEST = {
  id: CHALLENGE.id,
  language: 'rust',
  testIds: CHALLENGE.tests.map(({ id }) => id),
} as ExerciseUnderTest;
const FIRST_FAILURE = CHALLENGE.tests[11];
const LATER_FAILURE = CHALLENGE.tests[19];

const outcomes = (failing: readonly string[]) =>
  UNDER_TEST.testIds.map((key) => ({ key, outcome: failing.includes(key) ? 'fail' : 'pass' }));

test.describe('a challenge (E7)', () => {
  test.beforeEach(async ({ shell, page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await shell.goto(urls.exercise(CHALLENGE.id, 'code'));
  });

  test('gives its rules, its constraints and three examples, and keeps the other cases closed', async ({
    page,
  }) => {
    for (const name of ['Reglas', 'Ejemplos', 'Restricciones'])
      await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
    await expect(page.getByText(CHALLENGE.tests[2].why)).toBeVisible();
    await expect(page.getByText(CHALLENGE.tests[3].why)).toHaveCount(0);
    await expect(page.getByText('Ver una solución razonada')).toHaveCount(0);
    await expect(page.getByText('Ver el programa completo y sus pruebas')).toHaveCount(0);
  });

  test('opens the case where a slow function ran out of time', async ({ page, compiler }) => {
    const passed = UNDER_TEST.testIds.slice(0, 11);
    await compiler.finishWith(UNDER_TEST, {
      status: 'timeout',
      tests: [],
      stdout: passed.map((key) => `__TALLER_TEST__${RUN_NONCE}:${key}:PASS\n`).join(''),
    });
    await page.getByRole('button', { name: 'Ejecutar y revisar' }).click();

    await expect(
      page.getByRole('heading', { name: `${FIRST_FAILURE.label}: el primero que no pasa` }),
    ).toBeVisible();
    await expect(page.getByText(FIRST_FAILURE.why)).toBeVisible();
    await expect(page.getByText(/da demasiados pasos con las grandes/)).toBeVisible();
    await expect(page.getByText('Caso 11: pasa')).toBeAttached();
    await expect(page.getByText('Caso 13: sin resultado')).toBeAttached();
  });

  test('opens only the first case that does not pass, and the solution when they all do', async ({
    page,
    compiler,
  }) => {
    await compiler.finishWith(UNDER_TEST, {
      status: 'failed',
      tests: outcomes([FIRST_FAILURE.id, LATER_FAILURE.id]),
    });
    await page.getByRole('button', { name: 'Ejecutar y revisar' }).click();

    await expect(
      page.getByRole('heading', { name: `${FIRST_FAILURE.label}: el primero que no pasa` }),
    ).toBeVisible();
    await expect(page.getByText(FIRST_FAILURE.why)).toBeVisible();
    await expect(page.getByText(LATER_FAILURE.why)).toHaveCount(0);
    await expect(page.getByText('Ver una solución razonada')).toHaveCount(0);
    const wide = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(wide).toBe(0);

    await compiler.answer(UNDER_TEST, 'passed');
    await page.getByRole('button', { name: 'Ejecutar y revisar' }).click();
    await expect(page.getByText('Ver una solución razonada')).toBeVisible();
    await expect(page.getByText('Ver el programa completo y sus pruebas')).toBeVisible();
  });
});
