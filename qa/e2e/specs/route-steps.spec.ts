import { expect, test } from '../fixtures';
import { frozenProgress } from '../lib/curriculum';
import { RUST_MODULES, RUST_STEPS, routeProgress } from '../lib/route-progress';
import { urls } from '../lib/urls';

const [FIRST, SECOND, THIRD] = RUST_STEPS;

test.describe('the steps of the route', () => {
  test('an empty browser shows the first step, the counters and the four modules open', async ({
    shell,
    route,
  }) => {
    await shell.goto(urls.view('recorrido'));

    await expect(shell.heading('recorrido')).toBeVisible();
    await expect(route.nextStepLabel()).toHaveText(`Vas por el escalón 1 de 12: ${FIRST.title}.`);
    await expect(route.nextStepTitle()).toHaveText(FIRST.title);
    await expect(route.completedCounter()).toHaveText('0 de 12 completados');
    await expect(route.module(RUST_MODULES[0])).toHaveAttribute('open', '');
    await expect(route.moduleCount(RUST_MODULES[0])).toHaveText('0/3');
    for (const title of RUST_MODULES.slice(1)) {
      await expect(route.module(title)).toHaveAttribute('open', '');
    }
    await expect(route.footerCompleted()).toHaveText('0 de 12');
  });

  test('checking the first step updates the counters, the card and the footer with one write', async ({
    shell,
    route,
    storage,
    page,
  }) => {
    await storage.watchWrites();
    await shell.goto(urls.view('recorrido'));

    await route.stepCheckbox(FIRST.title).check();

    await expect(route.completedCounter()).toHaveText('1 de 12 completados');
    await expect(route.moduleCount(RUST_MODULES[0])).toHaveText('1/3');
    await expect(route.nextStepLabel()).toContainText('Vas por el escalón 2 de 12:');
    await expect(route.nextStepTitle()).toHaveText(SECOND.title);
    await expect(route.footerCompleted()).toHaveText('1 de 12');
    await expect(shell.progressBar).toHaveJSProperty('value', 1);
    await expect(route.stepCheckbox(FIRST.title)).toBeFocused();
    expect(await storage.writes()).toEqual(['set taller-learning-v1']);
    const stored = JSON.parse((await storage.snapshot())['taller-learning-v1'] ?? '{}');
    expect(stored.completed).toEqual(['rust-first-session']);

    await page.reload();
    await expect(route.stepCheckbox(FIRST.title)).toBeChecked();
  });

  test('the frozen progress of master shows the Go route quietly and the Rust one after switching', async ({
    shell,
    route,
    storage,
  }) => {
    await storage.seed(frozenProgress);
    await storage.watchWrites();
    await shell.goto(urls.view('recorrido'));

    await expect(route.nextStepLabel()).toContainText('Vas por el escalón 1 de 12:');
    await expect(route.nextStepTitle()).toHaveText('Modificá tu primer ejemplo');
    expect(await storage.writes()).toEqual([]);
    await expect(shell.toast).toHaveText('');

    await shell.switchLanguage('rust');

    await expect(route.completedCounter()).toHaveText('2 de 12 completados');
    await expect(route.nextStepLabel()).toContainText('Vas por el escalón 3 de 12:');
    await expect(route.nextStepTitle()).toHaveText(THIRD.title);
    await expect(shell.toast).toHaveText('Recorrido de Rust. Tu otro avance sigue guardado.');
  });

  test('with every step done the banner appears, the person reaches the tower and the card leads to the project', async ({
    shell,
    route,
    storage,
    page,
  }) => {
    await storage.seed({
      'taller-learning-v1': routeProgress({ completed: RUST_STEPS.map((step) => step.id) }),
    });
    await shell.goto(urls.view('recorrido'));

    await expect(route.completionBanner()).toBeVisible();
    await expect(route.nextStepLabel()).toContainText('Subiste los 12 escalones.');
    await expect(route.staircase()).toHaveAccessibleName(/en la puerta de la torre\.$/);
    await route.continueProject().click();

    await expect(page).toHaveURL(urls.view('proyecto'));
    await expect(shell.heading('proyecto')).toBeVisible();
  });

  test('a hash navigation away and back shows the saved progress and marks the menu', async ({
    shell,
    route,
    storage,
  }) => {
    await storage.seed({ 'taller-learning-v1': routeProgress({ completed: [FIRST.id] }) });
    await shell.goto(urls.view('recorrido'));

    await shell.openFromMenu('biblioteca');
    await shell.openFromMenu('recorrido');

    await expect(route.completedCounter()).toHaveText('1 de 12 completados');
    await expect(route.stepCheckbox(FIRST.title)).toBeChecked();
    await expect(shell.menuLink('recorrido')).toHaveAttribute('aria-current', 'page');
  });

  test('the keyboard opens the modules, checks a step, opens a lesson and chooses a duration', async ({
    shell,
    route,
    page,
  }) => {
    await shell.goto(urls.view('recorrido'));

    await route.moduleSummary(RUST_MODULES[1]).focus();
    await page.keyboard.press('Enter');
    await expect(route.module(RUST_MODULES[1])).not.toHaveAttribute('open');
    await page.keyboard.press('Space');
    await expect(route.module(RUST_MODULES[1])).toHaveAttribute('open', '');

    await route.stepCheckbox(FIRST.title).focus();
    await page.keyboard.press('Space');
    await expect(route.stepCheckbox(FIRST.title)).toBeChecked();

    await route.stepTitle(SECOND.title).focus();
    await page.keyboard.press('Enter');
    await expect(route.lesson).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#lesson-dialog')).toHaveCount(0);

    await route.duration(45).focus();
    await page.keyboard.press('Space');
    await expect(route.duration(45)).toHaveAttribute('aria-pressed', 'true');
  });

  test('the tab order of the page is the one of today', async ({ shell, route, page }) => {
    await shell.goto(urls.view('recorrido'));
    const order = [
      route.startSession(),
      route.duration(15),
      route.duration(25),
      route.duration(45),
      route.timerButton('Iniciar foco'),
      route.resetTimer(),
      ...RUST_MODULES.flatMap((title, index) => [
        route.moduleSummary(title),
        ...RUST_STEPS.slice(index * 3, index * 3 + 3).flatMap((step) => [
          route.stepCheckbox(step.title),
          route.stepTitle(step.title),
          route.stepOpen(step.title),
        ]),
      ]),
      route.libraryLink(),
    ];

    await route.focusMain();
    for (const element of order) {
      await page.keyboard.press('Tab');
      await expect(element).toBeFocused();
    }
  });

  test('printing hides the focus timer and keeps the next step', async ({ shell, route, page }) => {
    await shell.goto(urls.view('recorrido'));

    await page.emulateMedia({ media: 'print' });

    await expect(route.timer()).toBeHidden();
    await expect(route.nextStepTitle()).toBeVisible();
  });

  test('the staircase of the hero is an image that says where the student is', async ({
    shell,
    route,
  }) => {
    await shell.goto(urls.view('recorrido'));

    await expect(route.staircase()).toHaveAccessibleName(/La persona está en el escalón 1\.$/);
  });
});
