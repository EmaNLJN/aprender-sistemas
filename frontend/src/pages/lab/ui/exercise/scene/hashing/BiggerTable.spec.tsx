import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import BiggerTable from './BiggerTable';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');
const listed = () => screen.getAllByRole('listitem').map((item) => item.textContent);

async function tap(user: ReturnType<typeof userEvent.setup>, ...names: string[]) {
  for (const name of names) await user.click(press(name));
}

const MOVE = 'Mudar la que sigue';

describe('BiggerTable', () => {
  it('does the sum again for each key', async () => {
    const user = userEvent.setup();
    render(<BiggerTable />);
    await tap(user, MOVE);
    expect(status()).toHaveTextContent('Al 15 le toca 15 % 10, que vale 5: pasa del cajón 0 al 5.');
    await tap(user, MOVE);
    expect(status()).toHaveTextContent('Al 21 le toca 21 % 10, que vale 1: sigue en el cajón 1.');
    await tap(user, MOVE);
    expect(status()).toHaveTextContent('El cajón 2 está vacío: no hay nada que mudar.');

    expect(listed()).toEqual([
      '0: 0',
      '1: 21',
      '2: 0',
      '3: 0',
      '4: 0',
      '5: 15',
      '6: 0',
      '7: 0',
      '8: 0',
      '9: 0',
    ]);
  });

  it('looks for the next free one when it is taken', async () => {
    const user = userEvent.setup();
    render(<BiggerTable />);
    await tap(user, MOVE, MOVE, MOVE, MOVE, MOVE);

    expect(status()).toHaveTextContent(
      'Al 18 le toca 18 % 10, que vale 8, y está ocupado: pasa del cajón 4 al 9. Ya se mudaron todas.',
    );
    expect(listed().slice(8)).toEqual(['8: 8', '9: 18']);
    await tap(user, 'Otra vez');
    expect(listed().every((drawer) => drawer?.endsWith(': 0'))).toBe(true);
  });
});
