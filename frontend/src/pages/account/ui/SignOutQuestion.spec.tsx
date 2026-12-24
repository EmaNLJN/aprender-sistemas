import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { installDialogMethods } from './dialog-methods.fixture';
import SignOutQuestion from './SignOutQuestion';
import type { SignOutQuestionState } from './use-sign-out-question';

const TITLE = 'Hay cambios que no llegaron a tu cuenta';
const KEPT_HINT =
  'Quedan en este navegador y se envían la próxima vez que ingreses acá con tu cuenta. Si no volvés, vencen en 30 días.';
const DISCARD_HINT = 'Se pierden y no se pueden recuperar.';
const UNSENT_HINT = 'Se pierden: en este navegador no queda nada guardado.';

let restoreDialogs: () => void;
beforeAll(() => {
  restoreDialogs = installDialogMethods();
});
afterAll(() => restoreDialogs());

function questionAbout(
  left: Partial<SignOutQuestionState['left']> = {},
  downloadable = false,
): SignOutQuestionState {
  return { left: { count: 2, reason: 'offline', keepable: true, ...left }, downloadable };
}

function renderQuestion(question: SignOutQuestionState) {
  const answer = vi.fn();
  const download = vi.fn();
  const outerClose = vi.fn();
  render(
    <dialog open onClose={outerClose}>
      <SignOutQuestion question={question} onAnswer={answer} onDownload={download} />
    </dialog>,
  );
  const dialog = screen.getByRole<HTMLDialogElement>('dialog', { name: TITLE });
  return { answer, download, outerClose, dialog };
}

const button = (name: string) => screen.getByRole('button', { name });

describe('the question of «Salir» about what was not sent', () => {
  it.each([
    [2, 'offline', '2 cambios no se pudieron enviar: no hay conexión con el taller.'],
    [1, 'signed-out', '1 cambio no se pudo enviar: tu sesión venció.'],
    [3, 'error', '3 cambios no se pudieron enviar: el taller no responde.'],
    [2, 'outdated', '2 cambios no se pudieron enviar: el taller no responde.'],
    [2, 'account-changed', '2 cambios no se pudieron enviar: el taller no responde.'],
  ])('says that %s changes stayed because of «%s»', (count, reason, text) => {
    renderQuestion(questionAbout({ count, reason }));

    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it('starts on the way back', () => {
    renderQuestion(questionAbout());

    expect(button('Volver al taller')).toHaveFocus();
  });

  it.each([
    ['Conservarlos y salir', 'keep'],
    ['Descartarlos y salir', 'discard'],
    ['Volver al taller', 'stay'],
  ])('when it can keep them, «%s» answers «%s»', async (name, choice) => {
    const { answer } = renderQuestion(questionAbout({}, true));

    await userEvent.setup().click(button(name));

    expect(answer).toHaveBeenCalledExactlyOnceWith(choice);
  });

  it('says what keeping and discarding do', () => {
    renderQuestion(questionAbout({}, true));

    expect(button('Conservarlos y salir')).toHaveAccessibleDescription(KEPT_HINT);
    expect(button('Descartarlos y salir')).toHaveAccessibleDescription(DISCARD_HINT);
    expect(screen.queryByRole('button', { name: 'Descargar una copia' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Salir sin enviarlos' })).toBeNull();
  });

  it.each([
    ['Salir sin enviarlos', 'discard'],
    ['Volver al taller', 'stay'],
  ])('when it cannot keep them, «%s» answers «%s»', async (name, choice) => {
    const { answer } = renderQuestion(questionAbout({ keepable: false }, true));

    await userEvent.setup().click(button(name));

    expect(answer).toHaveBeenCalledExactlyOnceWith(choice);
  });

  it('does not offer to keep what it cannot keep', () => {
    renderQuestion(questionAbout({ keepable: false }, true));

    expect(screen.queryByRole('button', { name: 'Conservarlos y salir' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Descartarlos y salir' })).toBeNull();
    expect(button('Salir sin enviarlos')).toHaveAccessibleDescription(UNSENT_HINT);
  });

  it('downloads without choosing to leave', async () => {
    const { answer, download, dialog } = renderQuestion(questionAbout({ keepable: false }, true));

    await userEvent.setup().click(button('Descargar una copia'));

    expect(download).toHaveBeenCalledOnce();
    expect(answer).not.toHaveBeenCalled();
    expect(dialog.open).toBe(true);
  });

  it('offers no copy when there is nothing to download', () => {
    renderQuestion(questionAbout({ keepable: false }, false));

    expect(screen.queryByRole('button', { name: 'Descargar una copia' })).toBeNull();
  });

  it('closing the question does not close the dialog around it', () => {
    const { answer, outerClose, dialog } = renderQuestion(questionAbout());

    act(() => dialog.close());

    expect(answer).toHaveBeenCalledExactlyOnceWith('stay');
    expect(outerClose).not.toHaveBeenCalled();
  });

  it('answers «stay» to Esc instead of closing by itself', () => {
    const { answer, dialog } = renderQuestion(questionAbout());
    const cancel = new Event('cancel', { cancelable: true });

    act(() => void dialog.dispatchEvent(cancel));

    expect(cancel.defaultPrevented).toBe(true);
    expect(answer).toHaveBeenCalledExactlyOnceWith('stay');
  });
});
