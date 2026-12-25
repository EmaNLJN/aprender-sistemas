import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createStore } from 'zustand/vanilla';
import { downloadJsonFile } from '../../../shared/lib/download-file';
import { stubDialogs } from '../../sign-in/ui/render-access';
import type { ProgressSync, ProgressSyncState, UnsentFile } from '../model/types';
import AccountMismatchDialog from './AccountMismatchDialog';
import { syncStateFactory } from './sync-state.factory';

vi.mock('../../../shared/lib/download-file', () => ({ downloadJsonFile: vi.fn() }));

const TITLE = 'Esta pestaña quedó con otra cuenta';
const INTRO =
  'En este navegador se ingresó con otra cuenta. Para no mezclar el progreso, esta pestaña dejó de sincronizar. Recargala para seguir con la cuenta que tiene la sesión.';
const KEPT =
  'Lo que esta pestaña no llegó a enviar queda en este navegador para la cuenta anterior: se envía cuando esa cuenta vuelva a ingresar acá, o vence en 30 días.';
const DOWNLOAD = 'Descargar lo que no se envió';
const HINT = 'Es un archivo para guardar aparte: el taller no lo puede volver a importar.';
const FILE: UnsentFile = { fileName: 'taller-cambios-sin-enviar.json', text: '{}' };

beforeAll(() => stubDialogs());
beforeEach(() => vi.mocked(downloadJsonFile).mockClear());

function renderDialog(state: Partial<ProgressSyncState>) {
  const store = createStore<ProgressSyncState>(() => syncStateFactory.build(state));
  const sync = { state: store, downloadUnsent: vi.fn(() => FILE) } as unknown as ProgressSync;
  const reload = vi.fn();
  render(<AccountMismatchDialog sync={sync} reloadDocument={reload} />);
  return { store, sync, reload };
}

const dialog = () => screen.getByRole('alertdialog', { name: TITLE });
const buttons = () => screen.getAllByRole('button').map((item) => item.textContent);
const button = (name: string) => screen.getByRole('button', { name });

describe('the tab left with another account', () => {
  // Another tab may move the progress to memory, or something more be typed, under the dialog.
  it('says what a reload would lose now, not what it would have lost when it opened', () => {
    const { store } = renderDialog({ accountMismatch: true });

    act(() => store.setState({ mode: 'shared', lostOnUnload: 2 }));

    expect(screen.getByText(/^Esta pestaña tiene 2 cambios/)).toBeVisible();
    expect(buttons()).toEqual([DOWNLOAD, 'Recargar']);
  });

  it('shows nothing while the session is of its account', () => {
    renderDialog({ accountMismatch: false });

    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('opens as soon as the engine finds the other account', () => {
    const { store } = renderDialog({});

    act(() => store.setState({ accountMismatch: true }));

    expect(dialog()).toBeInTheDocument();
  });

  it('in the browser says what waits for the previous account, and only reloads', () => {
    renderDialog({ accountMismatch: true });

    expect(dialog()).toHaveAccessibleDescription(`${INTRO} ${KEPT}`);
    expect(screen.queryByText(HINT)).toBeNull();
    expect(buttons()).toEqual(['Recargar']);
    expect(screen.getByRole('heading', { name: TITLE })).toHaveFocus();
  });

  it.each([
    [
      2,
      'Esta pestaña tiene 2 cambios que no llegaron a enviarse, y se pierden al recargar. Si los querés, descargá una copia antes.',
    ],
    [
      1,
      'Esta pestaña tiene 1 cambio que no llegó a enviarse, y se pierde al recargar. Si lo querés, descargá una copia antes.',
    ],
  ])('in memory with %s unsent offers the copy first', (lostOnUnload, loss) => {
    renderDialog({ mode: 'blocked', accountMismatch: true, lostOnUnload });

    expect(dialog()).toHaveAccessibleDescription(`${INTRO} ${loss} ${HINT}`);
    expect(button(DOWNLOAD)).toHaveAccessibleDescription(HINT);
    expect(buttons()).toEqual([DOWNLOAD, 'Recargar']);
    expect(screen.getByRole('heading', { name: TITLE })).toHaveFocus();
  });

  it('in memory with nothing unsent only reloads', () => {
    renderDialog({ mode: 'shared', accountMismatch: true });

    expect(dialog()).toHaveAccessibleDescription(INTRO);
    expect(screen.queryByText(HINT)).toBeNull();
    expect(buttons()).toEqual(['Recargar']);
  });

  it('downloads what was not sent without reloading', async () => {
    const { reload } = renderDialog({ mode: 'shared', accountMismatch: true, lostOnUnload: 2 });

    await userEvent.setup().click(button(DOWNLOAD));

    expect(downloadJsonFile).toHaveBeenCalledExactlyOnceWith(FILE);
    expect(reload).not.toHaveBeenCalled();
  });

  it('reloads with its button', async () => {
    const { reload } = renderDialog({ accountMismatch: true });

    await userEvent.setup().click(button('Recargar'));

    expect(reload).toHaveBeenCalledOnce();
  });
});
