import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { stubDialogs } from '../../../features/sign-in/ui/render-access';
import SignOutQuestion from './SignOutQuestion';
import type { SignOutQuestionState } from './use-sign-out-question';

const TITLE = 'Hay cambios que no llegaron a tu cuenta';
const KEPT_HINT =
  'Quedan en este navegador y se envían la próxima vez que ingreses acá con tu cuenta. Si no volvés, vencen en 30 días.';
const DISCARD_HINT = 'Se pierden y no se pueden recuperar.';
const UNSENT_HINT = 'Se pierden: en este navegador no queda nada guardado.';

beforeAll(() => stubDialogs());

function questionAbout(
  left: Partial<SignOutQuestionState['left']> = {},
  downloadable = false,
): SignOutQuestionState {
  const asked = { count: 2, reason: 'offline', keepable: true, ...left };
  return { left: asked, downloadable, interrupting: false, since: null };
}

function renderQuestion(question: SignOutQuestionState) {
  const answer = vi.fn();
  const download = vi.fn();
  render(<SignOutQuestion question={question} onAnswer={answer} onDownload={download} />);
  const dialog = screen.getByRole<HTMLDialogElement>('dialog', { name: TITLE });
  return { answer, download, dialog };
}

const button = (name: string) => screen.getByRole('button', { name });

describe('the question of «Salir» about what was not sent', () => {
  it.each([
    [2, 'offline', '2 cambios no se pudieron enviar: no hay conexión con el taller.'],
    [1, 'signed-out', '1 cambio no se pudo enviar: tu sesión venció.'],
    [3, 'error', '3 cambios no se pudieron enviar: el taller no responde.'],
    [2, 'outdated', '2 cambios no se pudieron enviar: el taller no responde.'],
    [2, 'account-changed', '2 cambios no se pudieron enviar: la sesión cambió de cuenta.'],
    [1, 'rejected', '1 cambio no se pudo enviar: el taller no lo aceptó.'],
    [2, 'rejected', '2 cambios no se pudieron enviar: el taller no los aceptó.'],
    [
      1,
      'erased',
      '1 cambio no se pudo enviar: tu progreso se borró desde otra pestaña o dispositivo.',
    ],
  ])('says that %s changes stayed because of «%s»', (count, reason, text) => {
    renderQuestion(questionAbout({ count, reason }));

    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it('describes itself with how many stayed and why', () => {
    const { dialog } = renderQuestion(questionAbout());

    expect(dialog).toHaveAccessibleDescription(
      '2 cambios no se pudieron enviar: no hay conexión con el taller.',
    );
  });

  it('closes with its cross, as the other dialogs of «Tu cuenta»', async () => {
    const { answer } = renderQuestion(questionAbout());

    await userEvent.setup().click(button('Cerrar'));

    expect(answer).toHaveBeenCalledWith('stay');
  });

  it('starts on the way back', () => {
    renderQuestion(questionAbout());

    expect(button('Volver al taller')).toHaveFocus();
  });

  it('starts on the title when it interrupts, whatever the browser focuses first', () => {
    const open = vi.spyOn(HTMLDialogElement.prototype, 'showModal').mockImplementation(function (
      this: HTMLDialogElement,
    ) {
      this.open = true;
      this.querySelector('button')!.focus();
    });

    renderQuestion({ ...questionAbout(), interrupting: true });

    expect(screen.getByRole('heading', { name: TITLE })).toHaveFocus();
    open.mockRestore();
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

  it('says that the copy cannot be imported back', () => {
    renderQuestion(questionAbout({ keepable: false }, true));

    expect(button('Descargar una copia')).toHaveAccessibleDescription(
      'Es un archivo para guardar aparte: el taller no lo puede volver a importar.',
    );
  });

  it('offers no copy when there is nothing to download', () => {
    renderQuestion(questionAbout({ keepable: false }, false));

    expect(screen.queryByRole('button', { name: 'Descargar una copia' })).toBeNull();
  });

  it('answers «stay» when the dialog closes, as Esc does', () => {
    const { answer, dialog } = renderQuestion(questionAbout());

    act(() => dialog.close());

    expect(answer).toHaveBeenCalledExactlyOnceWith('stay');
  });
});
