import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { beforeAll, describe, expect, it } from 'vitest';
import { PRIVACY_NOTICE } from '../config/privacy-notice';
import PrivacyNoticeDialog from './PrivacyNoticeDialog';
import PrivacyNoticeText from './PrivacyNoticeText';

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
});

const Opener = () => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Aviso de privacidad
      </button>
      {open ? <PrivacyNoticeDialog onClose={() => setOpen(false)} /> : null}
    </>
  );
};

describe('the privacy notice', () => {
  it('carries the version that the stack accepts by default', () => {
    expect(PRIVACY_NOTICE.version).toBe('2026-12-dev-3');
  });

  it('says that the code runs on the server of the workshop and names no Playground', () => {
    const { container } = render(<PrivacyNoticeText headingLevel={2} />);

    expect(container).toHaveTextContent(
      'Tu código se ejecuta en el servidor del taller, en un entorno aislado. No se lo mandamos a ningún otro servicio.',
    );
    expect(container).not.toHaveTextContent(/playground|play\.rust-lang\.org|play\.golang\.org/i);
  });

  it('says where the progress is kept, now that it belongs to the account (D1c)', () => {
    const { container } = render(<PrivacyNoticeText headingLevel={2} />);

    expect(container).toHaveTextContent(
      'El resto de tu avance se guarda en tu cuenta, en el servidor, y también en el navegador que uses, salvo que elijas «Estoy en una computadora compartida».',
    );
    expect(container).toHaveTextContent(
      '«Borrar todo» borra tu avance de la cuenta y de este navegador, pero no el historial de lo que ejecutaste ni las copias que importaste.',
    );
    expect(container).toHaveTextContent(
      'Usá «Salir» al terminar y no marques «Recordarme». Si activás «Estoy en una computadora compartida» en «Tu cuenta», tu avance no queda guardado en ese navegador.',
    );
    expect(container).not.toHaveTextContent(/sólo en (este|el) navegador/);
  });

  it('says that every execution keeps the code and its result on the server', () => {
    const { container } = render(<PrivacyNoticeText headingLevel={2} />);

    expect(container).toHaveTextContent(
      'Cada vez que ejecutás un ejercicio, el código que mandaste y su resultado se guardan en el servidor.',
    );
  });

  it('shows each section under a heading of the level it is given', () => {
    render(<PrivacyNoticeText headingLevel={2} />);
    for (const section of PRIVACY_NOTICE.sections) {
      expect(screen.getByRole('heading', { level: 2, name: section.heading })).toBeInTheDocument();
    }
  });

  it('opens as a dialog named after the notice and gives the focus back when it closes', async () => {
    const user = userEvent.setup();
    render(<Opener />);
    const opener = screen.getByRole('button', { name: 'Aviso de privacidad' });
    await user.click(opener);
    expect(screen.getByRole('dialog', { name: 'Aviso de privacidad' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(screen.queryByRole('dialog', { name: 'Aviso de privacidad' })).toBeNull();
    expect(opener).toHaveFocus();
  });
});
