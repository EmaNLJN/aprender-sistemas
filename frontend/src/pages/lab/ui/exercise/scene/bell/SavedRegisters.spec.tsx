import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import SavedRegisters from './SavedRegisters';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');
const registers = () => screen.getAllByRole('listitem').map((note) => note.textContent);

describe('SavedRegisters', () => {
  it('gives the program its numbers back if they were written down before', async () => {
    const user = userEvent.setup();
    render(<SavedRegisters />);
    await user.click(press('Anotar los números'));
    expect(status()).toHaveTextContent('Anotaste en la ficha 50, 60, 70 y 80.');
    await user.click(press('Atender el timbre'));
    expect(registers()).toEqual(['r0: 33', 'r1: 33', 'r2: 66', 'r3: 0']);
    await user.click(press('Volver a ponerlos'));
    await user.click(press('Seguir con el programa'));

    expect(registers()).toEqual(['r0: 50', 'r1: 60', 'r2: 70', 'r3: 80']);
    expect(status()).toHaveTextContent('El programa siguió con sus números, y ni se enteró.');
  });

  it('lets them be lost', async () => {
    const user = userEvent.setup();
    render(<SavedRegisters />);
    await user.click(press('Volver a ponerlos'));
    expect(status()).toHaveTextContent('La ficha está vacía: no hay nada para volver a poner.');
    await user.click(press('Atender el timbre'));
    await user.click(press('Anotar los números'));
    expect(status()).toHaveTextContent('Anotaste en la ficha 33, 33, 66 y 0.');
    await user.click(press('Volver a ponerlos'));
    await user.click(press('Seguir con el programa'));

    expect(status()).toHaveTextContent('El programa siguió con números que no eran los suyos.');
    await user.click(press('Otra vez'));
    expect(registers()).toEqual(['r0: 50', 'r1: 60', 'r2: 70', 'r3: 80']);
  });

  it('answers the bell only once', async () => {
    const user = userEvent.setup();
    render(<SavedRegisters />);
    await user.click(press('Anotar los números'));
    await user.click(press('Atender el timbre'));
    await user.click(press('Volver a ponerlos'));
    await user.click(press('Atender el timbre'));

    expect(status()).toHaveTextContent('El timbre 33 ya está atendido.');
    expect(registers()).toEqual(['r0: 50', 'r1: 60', 'r2: 70', 'r3: 80']);
  });

  it('keeps the focus on the button that starts over', async () => {
    const user = userEvent.setup();
    render(<SavedRegisters />);
    await user.click(press('Atender el timbre'));
    await user.click(press('Seguir con el programa'));

    expect(press('Otra vez')).toHaveFocus();
  });

  it('does not go on while the bell is ringing', async () => {
    const user = userEvent.setup();
    render(<SavedRegisters />);
    await user.click(press('Seguir con el programa'));

    expect(status()).toHaveTextContent('Todavía no: el timbre 33 sigue sonando.');
  });
});
