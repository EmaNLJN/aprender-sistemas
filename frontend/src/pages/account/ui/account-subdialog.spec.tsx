import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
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
afterEach(() => vi.unstubAllGlobals());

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

  it('lets Escape through as soon as the answer is on the screen', async () => {
    // Without act, React paints the answer and runs the passive effects later, as in the browser.
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', false);
    const container = document.body.appendChild(document.createElement('div'));
    const root = createRoot(container);
    const draw = (busy: boolean, text: string) =>
      root.render(
        <AccountSubdialog title="Acción" busy={busy} onClose={vi.fn()}>
          <p>{text}</p>
        </AccountSubdialog>,
      );
    const pressEscape = () => {
      const key = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
      document.body.dispatchEvent(key);
      return key.defaultPrevented;
    };
    draw(true, 'Enviando');
    await vi.waitFor(() => expect(pressEscape()).toBe(true));

    const blocked = new Promise<boolean>((resolve) => {
      new MutationObserver((_changes, observer) => {
        observer.disconnect();
        resolve(pressEscape());
      }).observe(container, { subtree: true, characterData: true, childList: true });
    });
    draw(false, 'No se pudo');
    expect(await blocked).toBe(false);
    expect(container.textContent).toContain('No se pudo');
    root.unmount();
    container.remove();
  });
});
