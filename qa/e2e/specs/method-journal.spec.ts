import { expect, test } from '../fixtures';
import { frozenProgress } from '../lib/curriculum';
import { routeFile } from '../lib/method-files';
import { serveImportOf } from '../lib/progress-import';
import { urls } from '../lib/urls';

const AUTOMATIC = 'Tus notas se guardan automáticamente en este navegador.';
const SAVED = 'Guardado. Tu próxima sesión ya tiene un punto de partida.';
const UNAVAILABLE = 'El guardado no está disponible. Exportá tu avance al terminar.';
const NOT_SAVED = 'No se pudo guardar. Exportá tu avance al terminar.';
const DEFAULT_NEXT = 'elegir un desafío pequeño del recorrido.';
const OWNERSHIP_NOTE = 'Entendí ownership con un ejemplo propio.';

function tutorPrompt(language: string, minutes: number, next: string): string {
  return `Estoy aprendiendo ${language} y ya sé programar. Me interesan los sistemas y el rendimiento. Tengo ${minutes} minutos. Trabajemos un concepto con un ejercicio pequeño relacionado con archivos, memoria o redes.\n\nPrimero pedime predecir qué va a pasar y justificarlo. Esperá mi intento. Después dame una pista por vez, sin escribir ni modificar mi solución.\n\nCuando aparezca una duda de API, consultá Context7 o documentación oficial y enlazá la fuente. Si no tenés acceso, decímelo. Al terminar, pedime resolver una variante y explicar qué aprendí.\n\nMi próximo paso: ${next}`;
}

test.describe('the journal', () => {
  test('starts empty in Rust and says that the notes are saved automatically', async ({
    shell,
    method,
  }) => {
    await shell.goto(urls.view('metodo'));
    await expect(method.journalHeading('Rust')).toBeVisible();
    await expect(method.learnedNote).toHaveValue('');
    await expect(method.nextNote).toHaveValue('');
    await expect(method.noteState).toHaveText(AUTOMATIC);
    await expect(method.tutorPrompt).toHaveText(tutorPrompt('Rust', 25, DEFAULT_NEXT));
  });

  test('writes once per keystroke, updates the status and the prompt, and keeps the note after reloading', async ({
    shell,
    method,
    storage,
    page,
  }) => {
    await storage.watchWrites();
    await shell.goto(urls.view('metodo'));
    await method.nextNote.pressSequentially('test');
    await expect(method.noteState).toHaveText(SAVED);
    expect(await storage.writes()).toEqual(Array(4).fill('set taller-learning-v1'));
    await expect(method.tutorPrompt).toHaveText(tutorPrompt('Rust', 25, 'test'));
    const saved = JSON.parse((await storage.snapshot())['taller-learning-v1'] ?? 'null') as {
      notes: { rust: { next: string } };
    };
    expect(saved.notes.rust.next).toBe('test');
    await page.reload();
    await expect(method.nextNote).toHaveValue('test');
  });

  test('shows the Go journal of the frozen master progress without writing, and the Rust note after switching', async ({
    shell,
    method,
    storage,
  }) => {
    await storage.seed(frozenProgress);
    await storage.watchWrites();
    await shell.goto(urls.view('metodo'));
    await expect(method.journalHeading('Go')).toBeVisible();
    await expect(method.learnedNote).toHaveValue('');
    await expect(shell.toast).toHaveText('');
    expect(await storage.writes()).toEqual([]);
    await shell.switchLanguage('rust');
    await expect(method.journalHeading('Rust')).toBeVisible();
    await expect(method.learnedNote).toHaveValue(OWNERSHIP_NOTE);
  });

  test('copies the exact prompt to the clipboard without writing', async ({
    shell,
    method,
    storage,
    context,
    page,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await storage.watchWrites();
    await shell.goto(urls.view('metodo'));
    await method.button('Copiar pedido para mi tutor').click();
    await expect(shell.toast).toHaveText('Pedido copiado. Pegalo en tu asistente.');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      tutorPrompt('Rust', 25, DEFAULT_NEXT),
    );
    expect(await storage.writes()).toEqual([]);
  });

  test('with the storage blocked says that saving is unavailable, then that it could not save', async ({
    shell,
    method,
    storage,
  }) => {
    await storage.block();
    await shell.goto(urls.view('metodo'));
    await expect(method.noteState).toHaveText(UNAVAILABLE);
    await method.learnedNote.pressSequentially('a');
    await expect(method.noteState).toHaveText(NOT_SAVED);
    await expect(shell.saveStatus('Exportá para conservar tu avance')).toBeVisible();
  });

  test('shows an imported note with HTML as text in the journal and in the prompt', async ({
    shell,
    method,
    api,
    page,
  }) => {
    const note = '<img src=x onerror=alert(1)>';
    const copy = routeFile({ version: 1, notes: { rust: { learned: note, next: note } } });
    serveImportOf(api, copy.buffer.toString('utf8'));
    await shell.goto(urls.view('metodo'));
    await method.importFile(copy);
    await expect(shell.toast).toHaveText(
      'Copia importada y combinada con el progreso de tu cuenta.',
    );
    await expect(method.learnedNote).toHaveValue(note);
    await expect(method.tutorPrompt).toContainText(`Mi próximo paso: ${note}`);
    await expect(page.locator('#main img, body > img')).toHaveCount(0);
  });
});
