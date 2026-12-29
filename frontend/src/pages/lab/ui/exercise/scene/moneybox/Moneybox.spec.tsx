import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import Moneybox from './Moneybox';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');
const listed = () => screen.getAllByRole('listitem').map((item) => item.textContent);

const LOOK = 'borrow()';
const CHANGE = 'borrow_mut()';

async function go(user: ReturnType<typeof userEvent.setup>, who: string, way: string) {
  await user.click(press(who));
  await user.click(press(way));
}

describe('Moneybox', () => {
  it('lets many look at the same time', async () => {
    const user = userEvent.setup();
    render(<Moneybox />);
    await go(user, 'Ana', LOOK);
    expect(status()).toHaveTextContent('Ana entró a mirar.');
    await go(user, 'Beto', LOOK);
    await go(user, 'Caro', LOOK);

    expect(status()).toHaveTextContent('Caro entró a mirar. Hay 3 mirando.');
    expect(listed()).toEqual(['Ana: mirando', 'Beto: mirando', 'Caro: mirando']);
  });

  it('stops the program when somebody wants to change what another one is looking at', async () => {
    const user = userEvent.setup();
    render(<Moneybox />);
    await go(user, 'Ana', LOOK);
    await go(user, 'Beto', CHANGE);
    expect(status()).toHaveTextContent(
      'Beto quiso entrar a cambiar, y Ana está mirando: el programa se corta.',
    );

    await go(user, 'Ana', 'salir');
    expect(status()).toHaveTextContent('El programa ya se cortó. Hay que empezar de nuevo.');
    await user.click(press('Empezar de nuevo'));
    expect(listed()).toEqual(['Ana: afuera', 'Beto: afuera', 'Caro: afuera']);
  });

  it.each([LOOK, CHANGE])('lets nobody else in while somebody changes it: %s', async (way) => {
    const user = userEvent.setup();
    render(<Moneybox />);
    await go(user, 'Beto', CHANGE);
    expect(status()).toHaveTextContent('Beto entró a cambiar. No hay nadie más adentro.');
    await go(user, 'Caro', way);

    expect(status()).toHaveTextContent('y Beto está cambiando: el programa se corta.');
  });

  it('can be changed when everybody left', async () => {
    const user = userEvent.setup();
    render(<Moneybox />);
    await go(user, 'Ana', LOOK);
    await go(user, 'Ana', 'salir');
    expect(status()).toHaveTextContent('Ana salió. No queda nadie adentro.');
    await go(user, 'Beto', CHANGE);

    expect(status()).toHaveTextContent('Beto entró a cambiar.');
  });

  it('says where the person who is chosen is, and forgets the last answer', async () => {
    const user = userEvent.setup();
    render(<Moneybox />);
    await go(user, 'Ana', LOOK);
    await user.click(press('Beto'));
    expect(status()).toHaveTextContent('Beto está afuera.');
    await user.click(press('Ana'));

    expect(status()).toHaveTextContent('Ana está mirando.');
  });

  it('lets nobody in after the program stopped', async () => {
    const user = userEvent.setup();
    render(<Moneybox />);
    await go(user, 'Ana', CHANGE);
    await user.click(press(LOOK));
    expect(status()).toHaveTextContent(
      'Ana quiso entrar a mirar, y todavía estaba cambiando: el programa se corta.',
    );
    await go(user, 'Beto', LOOK);

    expect(status()).toHaveTextContent('El programa ya se cortó. Hay que empezar de nuevo.');
    expect(listed()[1]).toBe('Beto: afuera');
    await user.click(press('Caro'));
    expect(status()).toHaveTextContent('El programa ya se cortó. Hay que empezar de nuevo.');
  });

  it('also stops with one person who did not leave before coming in again', async () => {
    const user = userEvent.setup();
    render(<Moneybox />);
    await go(user, 'Caro', 'salir');
    expect(status()).toHaveTextContent('Caro ya estaba afuera.');
    await go(user, 'Ana', LOOK);
    await go(user, 'Ana', CHANGE);

    expect(status()).toHaveTextContent(
      'Ana quiso entrar a cambiar, y todavía estaba mirando: el programa se corta.',
    );
  });
});
