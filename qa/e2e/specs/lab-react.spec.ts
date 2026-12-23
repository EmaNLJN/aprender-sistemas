import { expect, test } from '../fixtures';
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
