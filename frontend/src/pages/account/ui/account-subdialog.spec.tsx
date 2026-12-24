import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { stubDialogs } from '../../../features/sign-in/ui/render-access';
import AccountSubdialog from './AccountSubdialog';

interface HarnessProps {
  onClose(): void;
}

const Harness = ({ onClose }: HarnessProps) => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Abrir
      </button>
      {open ? (
        <AccountSubdialog title="Acción" onClose={onClose}>
          <button type="button" onClick={() => setOpen(false)}>
            Listo
          </button>
        </AccountSubdialog>
      ) : null}
    </>
  );
};

beforeAll(stubDialogs);

describe('AccountSubdialog', () => {
  it('closes its modal before giving the focus back, without calling onClose again', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<Harness onClose={onClose} />);
    const opener = screen.getByRole('button', { name: 'Abrir' });
    await user.click(opener);
    const dialog = screen.getByRole<HTMLDialogElement>('dialog', { name: 'Acción' });
    const openWhenFocused: boolean[] = [];
    vi.spyOn(opener, 'focus').mockImplementation(() => {
      openWhenFocused.push(dialog.open);
    });
    await user.click(screen.getByRole('button', { name: 'Listo' }));
    await waitFor(() => expect(openWhenFocused).toEqual([false]));
    expect(onClose).not.toHaveBeenCalled();
  });

  it('keeps its cancel to itself', async () => {
    const user = userEvent.setup();
    const onOuterCancel = vi.fn();
    render(
      <dialog open onCancel={onOuterCancel}>
        <Harness onClose={vi.fn()} />
      </dialog>,
    );
    await user.click(screen.getByRole('button', { name: 'Abrir' }));
    fireEvent(
      screen.getByRole('dialog', { name: 'Acción' }),
      new Event('cancel', { bubbles: false, cancelable: true }),
    );
    expect(onOuterCancel).not.toHaveBeenCalled();
  });
});
