import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import SixteenDoors from './SixteenDoors';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');
const listed = () => screen.getAllByRole('listitem').map((item) => item.textContent);

async function tap(user: ReturnType<typeof userEvent.setup>, ...names: string[]) {
  for (const name of names) await user.click(press(name));
}

const DIVIDE = 'Dividir por 16';

describe('SixteenDoors', () => {
  it('gets the doors from the last one to the first one', async () => {
    const user = userEvent.setup();
    render(<SixteenDoors />);
    await tap(user, DIVIDE);
    expect(status()).toHaveTextContent(
      'Al dividir 300 por 16 sobran 12: es la puerta del piso 3. Quedan 18.',
    );
    expect(listed()).toEqual(['piso 1: 0', 'piso 2: 0', 'piso 3: 12']);
    await tap(user, DIVIDE, DIVIDE);

    expect(status()).toHaveTextContent(
      'Al dividir 1 por 16 sobra 1: es la puerta del piso 1. Las puertas son 1, 2 y 12.',
    );
  });

  it.each([
    ['77', ['piso 1: 0', 'piso 2: 4', 'piso 3: 13']],
    ['4095', ['piso 1: 15', 'piso 2: 15', 'piso 3: 15']],
  ])('gets to the account %s', async (account, doors) => {
    const user = userEvent.setup();
    render(<SixteenDoors />);
    await tap(user, account, DIVIDE, DIVIDE, DIVIDE);

    expect(listed()).toEqual(doors);
    await tap(user, 'Otra vez');
    expect(listed()[2]).toBe('piso 3: 0');
  });
});
