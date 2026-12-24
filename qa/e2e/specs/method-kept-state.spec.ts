import { readFileSync } from 'node:fs';
import { expect, test } from '../fixtures';
import { FROZEN_EXPORTS } from '../lib/method-files';
import { serveImportOf } from '../lib/progress-import';
import { urls } from '../lib/urls';

const IMPORTED = 'Copia importada y combinada con el progreso de tu cuenta.';
const RESET_DONE = 'Progreso reiniciado. Un nuevo comienzo.';
const SAVED = 'Guardado. Tu próxima sesión ya tiene un punto de partida.';

test('after a successful import the focus stays on «Importar una copia»', async ({
  shell,
  method,
  api,
}) => {
  serveImportOf(api, readFileSync(FROZEN_EXPORTS.d0e1b49, 'utf8'));
  await shell.goto(urls.view('metodo'));
  await method.importFile(FROZEN_EXPORTS.d0e1b49);
  await expect(shell.toast).toHaveText(IMPORTED);
  await expect(method.button('Importar una copia')).toBeFocused();
});

test('after Borrar todo the focus goes back to «Borrar mi progreso»', async ({ shell, method }) => {
  await shell.goto(urls.view('metodo'));
  await method.resetEverything();
  await expect(shell.toast).toHaveText(RESET_DONE);
  await expect(method.resetProgress()).toBeFocused();
});

test('#note-state keeps its last text after importing and after Borrar todo', async ({
  shell,
  method,
  api,
}) => {
  serveImportOf(api, readFileSync(FROZEN_EXPORTS.d0e1b49, 'utf8'));
  await shell.goto(urls.view('metodo'));
  await method.nextNote.pressSequentially('x');
  await expect(method.noteState).toHaveText(SAVED);
  await method.importFile(FROZEN_EXPORTS.d0e1b49);
  await expect(shell.toast).toHaveText(IMPORTED);
  await expect(method.noteState).toHaveText(SAVED);
  await method.resetEverything();
  await expect(shell.toast).toHaveText(RESET_DONE);
  await expect(method.noteState).toHaveText(SAVED);
});
