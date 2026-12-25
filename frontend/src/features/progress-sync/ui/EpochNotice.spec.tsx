import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from 'zustand';
import { downloadJsonFile } from '../../../shared/lib/download-file';
import type { EpochChange } from '../model/types';
import EpochNotice from './EpochNotice';
import { COPY_FILE, fakeSync } from './sync-surfaces.fixture';

vi.mock('../../../shared/lib/download-file', () => ({ downloadJsonFile: vi.fn() }));

const ERASED =
  'Tu progreso se borró desde otra pestaña o dispositivo. Te mostramos tu cuenta como quedó.';
const DATED =
  'Tu progreso se borró desde otra pestaña o dispositivo el 3 de octubre de 2025 a las 14:32. Te mostramos tu cuenta como quedó.';

beforeEach(() => vi.mocked(downloadJsonFile).mockClear());

function change(count: number, resetAt: string | null = null): EpochChange {
  return { resetAt, ownReset: false, copy: count > 0 ? { count, persisted: true } : null };
}

function renderNotice(initial: EpochChange) {
  const sync = fakeSync({ epochChange: initial });
  const Current = () => {
    const current = useStore(sync.asSync.state, (state) => state.epochChange);
    return current === null ? null : <EpochNotice sync={sync.asSync} change={current} />;
  };
  render(<Current />);
  return { sync, user: userEvent.setup() };
}

const button = (name: string) => screen.getByRole('button', { name });
const buttons = () => screen.queryAllByRole('button').map((item) => item.textContent);

describe('the notice of a progress erased elsewhere', () => {
  it('says when, in one paragraph, and ends with «Entendido»', async () => {
    const at = new Date(2025, 9, 3, 14, 32).toISOString();
    const { sync, user } = renderNotice(change(0, at));
    expect(screen.getByText(DATED).tagName).toBe('P');
    expect(buttons()).toEqual(['Entendido']);
    await user.click(button('Entendido'));
    expect(sync.dismissEpochChange).toHaveBeenCalledOnce();
    expect(sync.discardEpochCopy).not.toHaveBeenCalled();
  });

  it.each([
    [
      2,
      '2 cambios de esta pestaña no llegaron a enviarse antes del borrado, y guardamos una copia.',
    ],
    [1, '1 cambio de esta pestaña no llegó a enviarse antes del borrado, y guardamos una copia.'],
  ])('offers the copy of %s changes, and no way to just forget it', (count, kept) => {
    renderNotice(change(count));
    expect(screen.getByText(`${ERASED} ${kept}`)).toBeVisible();
    expect(buttons()).toEqual(['Descargar la copia', 'Descartar la copia']);
  });

  it('downloads the copy and stays', async () => {
    const { sync, user } = renderNotice(change(2));
    await user.click(button('Descargar la copia'));
    expect(downloadJsonFile).toHaveBeenCalledWith(COPY_FILE);
    expect(sync.discardEpochCopy).not.toHaveBeenCalled();
    expect(button('Descartar la copia')).toBeVisible();
  });

  it.each([
    [2, '¿Descartar la copia? Esos 2 cambios no se pueden recuperar.'],
    [1, '¿Descartar la copia? Ese cambio no se puede recuperar.'],
  ])('asks before discarding %s changes, and «Cancelar» goes back', async (count, question) => {
    const { sync, user } = renderNotice(change(count));
    await user.click(button('Descartar la copia'));
    expect(screen.getByText(question)).toBeVisible();
    expect(buttons()).toEqual(['Descartar', 'Cancelar']);
    expect(button('Cancelar')).toHaveFocus();
    await user.click(button('Cancelar'));
    expect(button('Descartar la copia')).toHaveFocus();
    expect(sync.discardEpochCopy).not.toHaveBeenCalled();
  });

  it('discards the copy and takes the notice away once confirmed', async () => {
    const { sync, user } = renderNotice(change(2));
    await user.click(button('Descartar la copia'));
    await user.click(button('Descartar'));
    expect(sync.discardEpochCopy).toHaveBeenCalledOnce();
    expect(sync.asSync.state.getState().epochChange).toBeNull();
    expect(screen.queryByText(ERASED, { exact: false })).toBeNull();
  });

  it('asks again when another erasure arrives during the question', async () => {
    const { sync, user } = renderNotice(change(2));
    await user.click(button('Descartar la copia'));
    act(() => sync.state.setState({ epochChange: change(3) }));
    expect(await screen.findByRole('button', { name: 'Descartar la copia' })).toBeVisible();
    expect(sync.discardEpochCopy).not.toHaveBeenCalled();
  });
});
