import { expect, test } from '../fixtures';
import { RUST_01 as FIRST_EXERCISE } from '../lib/compiler-results';
import { LAB_KEY } from '../lib/lab-storage';
import { urls } from '../lib/urls';

// What the port changes on purpose (spec 021, «Lo que el port cambia a propósito», X1 and C2):
// the folding panels stay as the student left them, «Otra pista» does not close the solution,
// the focus stays on the pressed button and the filter status names the search.
const COMMUNITY_NOTES = 'Qué tomamos de estos recorridos y de la comunidad';
const FIRST_MISSION = 'Tu primera crate';
const PREVIEW = 'Ver el programa completo y sus pruebas';
const SOLUTION = 'Ver una solución razonada';
const CUSTOM_CASE = '＋ Inventá tu propio caso';
const REASONING = 'Contrastar con el razonamiento del revisor';
const OUTPUT = 'Ver la salida del compilador y del programa';
const FAILING_CASE = 'Reactor vacío';
const FAILED_HEADING = '2 de 3: encontramos algo para explorar.';
const RUST_01 = 'rust-01';

test.describe('the map after a filter', () => {
  test('the notes and the project missions stay open after a level and «Clásicos y sistemas»', async ({
    shell,
    lab,
  }) => {
    await shell.goto(urls.view('laboratorio'));
    await lab.panelToggle(COMMUNITY_NOTES).click();
    await lab.panelToggle(FIRST_MISSION).click();

    await lab.levelButton('Intermedio').click();
    await lab.extrasButton().click();

    await expect(lab.panel(COMMUNITY_NOTES)).toHaveAttribute('open', '');
    await expect(lab.panel(FIRST_MISSION)).toHaveAttribute('open', '');
  });

  test('«Repasar pendientes» keeps the notes open and the focus on its button', async ({
    shell,
    lab,
  }) => {
    await shell.goto(urls.view('laboratorio'));
    await lab.panelToggle(COMMUNITY_NOTES).click();

    await lab.dueButton().click();

    await expect(lab.dueButton()).toHaveText('Ver todos');
    await expect(lab.dueButton()).toBeFocused();
    await expect(lab.panel(COMMUNITY_NOTES)).toHaveAttribute('open', '');
  });

  test('the filter status names the search after a level and «Clásicos y sistemas»', async ({
    shell,
    lab,
  }) => {
    await shell.goto(urls.view('laboratorio'));
    await lab.searchBox().fill('memoria');
    await expect(lab.filterStatus()).toContainText('para tu búsqueda');

    await lab.levelButton('Todos los niveles').click();
    await expect(lab.filterStatus()).toContainText('para tu búsqueda');

    await lab.extrasButton().click();
    await expect(lab.filterStatus()).toHaveText(
      /^\d+ desafíos visibles para tu búsqueda · ampliación Clásicos y sistemas\.$/,
    );
  });
});

test.describe('the exercise after an action', () => {
  test('«Otra pista» does not close the solution', async ({ shell, lab }) => {
    await shell.goto(urls.exercise(RUST_01, 'code'));
    await lab.hintButton().click();
    await lab.panelToggle(SOLUTION).click();

    await lab.hintButton().click();

    await expect(lab.hints()).toHaveCount(2);
    await expect(lab.panel(SOLUTION)).toHaveAttribute('open', '');
  });

  test('confirming «Restaurar inicio» keeps the preview, the solution and your own case open', async ({
    shell,
    lab,
  }) => {
    await shell.goto(urls.exercise(RUST_01, 'code'));
    await lab.panelToggle(PREVIEW).click();
    await lab.panelToggle(SOLUTION).click();
    await lab.panelToggle(CUSTOM_CASE).click();

    await lab.restoreStarterButton().click();
    await lab.continueButton().click();

    await expect(lab.editor('rust')).toBeFocused();
    await expect(lab.panel(PREVIEW)).toHaveAttribute('open', '');
    await expect(lab.panel(SOLUTION)).toHaveAttribute('open', '');
    await expect(lab.panel(CUSTOM_CASE)).toHaveAttribute('open', '');
  });

  test('confirming «Cargarla y experimentar» keeps the preview and the solution open', async ({
    shell,
    lab,
  }) => {
    await shell.goto(urls.exercise(RUST_01, 'code'));
    await lab.panelToggle(PREVIEW).click();
    await lab.panelToggle(SOLUTION).click();

    await lab.loadSolutionButton().click();
    await lab.continueButton().click();

    await expect(lab.editor('rust')).toBeFocused();
    await expect(lab.panel(PREVIEW)).toHaveAttribute('open', '');
    await expect(lab.panel(SOLUTION)).toHaveAttribute('open', '');
  });

  test('a self-assessment keeps the reasoning open and the focus on the chosen button', async ({
    shell,
    lab,
  }) => {
    await shell.goto(urls.exercise(RUST_01, 'reflect'));
    await lab.panelToggle(REASONING).click();

    await lab.confidenceButton('Puedo explicarlo sin mirar').click();

    await expect(lab.nextReview()).toBeVisible();
    await expect(lab.confidenceButton('Puedo explicarlo sin mirar')).toBeFocused();
    await expect(lab.panel(REASONING)).toHaveAttribute('open', '');
  });
});

test.describe('the review after running again', () => {
  test('a case that still fails and the output stay as the student left them', async ({
    shell,
    lab,
    compiler,
  }) => {
    await compiler.answer(FIRST_EXERCISE, 'failedTest');
    await shell.goto(urls.exercise(RUST_01, 'code'));
    await lab.runCode();
    await expect(lab.testCase(FAILING_CASE)).toHaveAttribute('open', '');
    await lab.testCaseToggle(FAILING_CASE).click();
    await lab.panelToggle(OUTPUT).click();

    await lab.runCode();

    await expect.poll(() => compiler.requests.length).toBe(2);
    await expect(lab.reviewHeading()).toHaveText(FAILED_HEADING);
    await expect(lab.testCase(FAILING_CASE)).not.toHaveAttribute('open');
    await expect(lab.panel(OUTPUT)).toHaveAttribute('open', '');
  });

  test('a case that fails again after an edit opens, though it was closed before', async ({
    shell,
    lab,
    compiler,
  }) => {
    await compiler.answer(FIRST_EXERCISE, 'failedTest');
    await shell.goto(urls.exercise(RUST_01, 'code'));
    await lab.runCode();
    await lab.testCaseToggle(FAILING_CASE).click();
    await expect(lab.testCase(FAILING_CASE)).not.toHaveAttribute('open');

    await lab.writeDraft('rust', 'fn energia(celdas: i32) -> i32 {\n    celdas\n}');
    await expect(lab.reviewHeading()).toHaveText('El código cambió. Revisémoslo.');
    await lab.runCode();

    await expect.poll(() => compiler.requests.length).toBe(2);
    await expect(lab.reviewHeading()).toHaveText(FAILED_HEADING);
    await expect(lab.testCase(FAILING_CASE)).toHaveAttribute('open', '');
  });
});

test.describe('the text the student writes', () => {
  test('undo after «Restaurar inicio» recovers the draft and saves it', async ({
    shell,
    lab,
    storage,
  }) => {
    const draft = 'fn energia(celdas: i32) -> i32 {\n    celdas * 7\n}';
    await shell.goto(urls.exercise(RUST_01, 'code'));
    await lab.writeDraft('rust', draft);
    await lab.restoreStarterButton().click();
    await lab.continueButton().click();
    await expect(lab.editor('rust')).toBeFocused();
    await expect(lab.editor('rust')).not.toContainText('celdas * 7');

    await lab.page.keyboard.press('ControlOrMeta+z');

    await expect(lab.editor('rust')).toContainText('celdas * 7');
    const saved = JSON.parse((await storage.snapshot())[LAB_KEY]);
    expect(saved.records[RUST_01].draft).toBe(draft);
  });

  test('a first empty line is kept in the three fields, and the preview shows what is sent', async ({
    shell,
    lab,
    storage,
    compiler,
  }) => {
    const draft = '\nfn energia(celdas: i32) -> i32 {\n    celdas * 7\n}';
    await compiler.answerWithCustom(FIRST_EXERCISE, 'passed', 'PASS');
    await shell.goto(urls.exercise(RUST_01, 'code'));
    await lab.writeDraft('rust', draft);
    await lab.customTestToggle().click();
    await lab.customTestBox('rust').fill('\nenergia(1) == 7');
    await lab.programPreviewToggle().click();
    await lab.runCode();
    await expect(lab.reviewHeading()).toHaveText('La idea funciona en estos casos.');
    expect(JSON.parse(compiler.bodies[0])).toMatchObject({
      code: draft,
      customTest: 'energia(1) == 7',
    });
    const preview = await lab.programPreview().textContent();
    expect(preview).toContain(draft);
    expect(preview).toContain('energia(1) == 7');

    await lab.tab('reflect').click();
    await lab.reflectionBox().fill('\nPorque multiplica.');
    await lab.tab('code').click();
    await expect(lab.customTestBox('rust')).toHaveValue('\nenergia(1) == 7');
    await lab.tab('reflect').click();
    await expect(lab.reflectionBox()).toHaveValue('\nPorque multiplica.');

    const { records } = JSON.parse((await storage.snapshot())[LAB_KEY]);
    expect(records[RUST_01]).toMatchObject({
      draft,
      customTest: '\nenergia(1) == 7',
      reflection: '\nPorque multiplica.',
    });
  });
});
