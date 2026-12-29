import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import Customs from './Customs';
import { GO_CUSTOMS, RUST_CUSTOMS } from './customs';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');
const listed = () => screen.getAllByRole('listitem').map((item) => item.textContent);
const paper = (name: string) => screen.getByRole('switch', { name });

describe('Customs', () => {
  it('lets pass what the papers of the page allow', async () => {
    const user = userEvent.setup();
    render(<Customs words={RUST_CUSTOMS} />);
    expect(status()).toHaveTextContent('Nadie pidió nada todavía.');
    await user.click(press('Pedir'));

    expect(status()).toHaveTextContent('Un programa quiere leer: pasa, y ni se entera.');
  });

  it.each([
    [[], ['escribir'], 7, ['1, estaba: sí', '2, quería escribir: sí', '4, fue un programa: sí']],
    [
      ['Está en la memoria'],
      ['escribir'],
      6,
      ['1, estaba: no', '2, quería escribir: sí', '4, fue un programa: sí'],
    ],
    [
      ['Es para programas'],
      [],
      5,
      ['1, estaba: sí', '2, quería escribir: no', '4, fue un programa: sí'],
    ],
    [
      ['Está en la memoria'],
      ['El kernel', 'escribir'],
      2,
      ['1, estaba: no', '2, quería escribir: sí', '4, fue un programa: no'],
    ],
    [
      [],
      ['El kernel', 'escribir'],
      3,
      ['1, estaba: sí', '2, quería escribir: sí', '4, fue un programa: no'],
    ],
    [
      ['Se puede escribir', 'Es para programas'],
      [],
      5,
      ['1, estaba: sí', '2, quería escribir: no', '4, fue un programa: sí'],
    ],
  ])(
    'changes the papers %j, asks for %j and leaves the note %i',
    async (papers, wishes, note, wires) => {
      const user = userEvent.setup();
      render(<Customs words={RUST_CUSTOMS} />);
      for (const name of papers) await user.click(paper(name));
      for (const name of wishes) await user.click(press(name));
      await user.click(press('Pedir'));

      expect(status()).toHaveTextContent(`y no puede. El procesador deja la nota ${note}.`);
      expect(listed()).toEqual(wires);
    },
  );

  it('does not leave the old answer when somebody else wants something else', async () => {
    const user = userEvent.setup();
    render(<Customs words={RUST_CUSTOMS} />);
    await user.click(press('escribir'));
    expect(status()).toHaveTextContent('Un programa quiere escribir: falta pedirlo.');
    await user.click(press('Pedir'));
    await user.click(press('El kernel'));

    expect(status()).toHaveTextContent('El kernel quiere escribir: falta pedirlo.');
    expect(listed()).toEqual(['1, estaba: –', '2, quería escribir: –', '4, fue un programa: –']);
  });

  it('lets the kernel read a page that is not for programs', async () => {
    const user = userEvent.setup();
    render(<Customs words={RUST_CUSTOMS} />);
    await user.click(paper('Es para programas'));
    await user.click(press('El kernel'));
    await user.click(press('Pedir'));

    expect(status()).toHaveTextContent('El kernel quiere leer: pasa, y ni se entera.');
  });

  it('knows about executing in Go', async () => {
    const user = userEvent.setup();
    render(<Customs words={GO_CUSTOMS} />);
    await user.click(press('ejecutar'));
    await user.click(press('Pedir'));

    expect(status()).toHaveTextContent(
      'Un programa quiere ejecutar, y no puede. El procesador deja la nota 21.',
    );
    await user.click(paper('Está prohibido ejecutarla'));
    expect(status()).toHaveTextContent('Cambiaron los papeles: falta pedir.');
    await user.click(press('Pedir'));
    expect(status()).toHaveTextContent('Un programa quiere ejecutar: pasa, y ni se entera.');
  });
});
