import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { stubDialogs } from '../../sign-in/ui/render-access';
import AccountChangedDialog from './AccountChangedDialog';

const DOWNLOAD = 'Descargar lo que no se envió';
const HINT = 'Es un archivo para guardar aparte: el taller no lo puede volver a importar.';

beforeAll(() => stubDialogs());

function renderDialog(lost = 2) {
  const download = vi.fn();
  const proceed = vi.fn();
  render(<AccountChangedDialog lost={lost} onDownload={download} onContinue={proceed} />);
  const dialog = screen.getByRole<HTMLDialogElement>('alertdialog', {
    name: 'Cambiaste de cuenta',
  });
  return { download, proceed, dialog };
}

const button = (name: string) => screen.getByRole('button', { name });

describe('«Cambiaste de cuenta»', () => {
  it.each([
    [
      2,
      'La cuenta anterior tiene 2 cambios en esta pestaña que no llegaron a enviarse, y se pierden al recargar. Si los querés, descargá una copia antes.',
    ],
    [
      1,
      'La cuenta anterior tiene 1 cambio en esta pestaña que no llegó a enviarse, y se pierde al recargar. Si lo querés, descargá una copia antes.',
    ],
  ])('says what %s unsent changes of the previous account lose', (lost, text) => {
    const { dialog } = renderDialog(lost);

    expect(dialog).toHaveAccessibleDescription(`${text} ${HINT}`);
  });

  it('starts on its title, whatever the browser focuses first: it opens by itself', () => {
    const open = vi.spyOn(HTMLDialogElement.prototype, 'showModal').mockImplementation(function (
      this: HTMLDialogElement,
    ) {
      this.open = true;
      this.querySelector('button')!.focus();
    });

    const { dialog } = renderDialog();

    expect(screen.getByRole('heading', { name: 'Cambiaste de cuenta' })).toHaveFocus();
    act(() => dialog.close());
    expect(screen.getByRole('heading', { name: 'Cambiaste de cuenta' })).toHaveFocus();
    open.mockRestore();
  });

  it('offers first what loses nothing', () => {
    renderDialog();

    expect(screen.getAllByRole('button').map((item) => item.textContent)).toEqual([
      DOWNLOAD,
      'Seguir',
    ]);
  });

  it('says next to the download that the copy cannot be imported back', () => {
    renderDialog();

    expect(button(DOWNLOAD)).toHaveAccessibleDescription(HINT);
  });

  it('downloads without going on', async () => {
    const { download, proceed } = renderDialog();

    await userEvent.setup().click(button(DOWNLOAD));

    expect(download).toHaveBeenCalledOnce();
    expect(proceed).not.toHaveBeenCalled();
  });

  it('goes on only with its button', async () => {
    const { proceed } = renderDialog();

    await userEvent.setup().click(button('Seguir'));

    expect(proceed).toHaveBeenCalledOnce();
  });

  it('does not end with Esc', () => {
    const { dialog } = renderDialog();
    const cancel = new Event('cancel', { cancelable: true });

    fireEvent(dialog, cancel);

    expect(cancel.defaultPrevented).toBe(true);
  });

  it('opens again when something closes it, on its title', () => {
    const { dialog, proceed } = renderDialog();
    button('Seguir').focus();

    act(() => dialog.close());

    expect(dialog.open).toBe(true);
    expect(screen.getByRole('heading', { name: 'Cambiaste de cuenta' })).toHaveFocus();
    expect(proceed).not.toHaveBeenCalled();
  });
});
