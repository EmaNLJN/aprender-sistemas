import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import FindChange from './FindChange';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');
const listed = () => screen.getAllByRole('listitem').map((item) => item.textContent);

async function tap(user: ReturnType<typeof userEvent.setup>, ...names: string[]) {
  for (const name of names) await user.click(press(name));
}

const COMPARE = 'Comparar las de la izquierda';

describe('FindChange', () => {
  it('goes down by the side that is different', async () => {
    const user = userEvent.setup();
    render(<FindChange />);
    expect(status()).toHaveTextContent(
      'Las raíces no coinciden, 232 y 263: algún pedazo es distinto.',
    );
    expect(listed()).toEqual([
      'mi árbol: 232 659 992 21 8 64 17',
      'el otro: 263 659 14 21 8 65 17',
    ]);
    await tap(user, COMPARE);
    expect(status()).toHaveTextContent('659 y 659: coinciden. El cambio está a la derecha.');
    await tap(user, COMPARE);

    expect(status()).toHaveTextContent(
      '64 y 65: son distintas. El cambio está a la izquierda. Es el pedazo 2, con 2 comparaciones.',
    );
    await tap(user, 'Otra vez');
    expect(status()).toHaveTextContent('Las raíces no coinciden');
  });

  it.each([0, 1, 2, 3])('finds the piece %i with the same two comparisons', async (piece) => {
    const user = userEvent.setup();
    render(<FindChange />);
    await tap(user, String(piece), COMPARE, COMPARE);

    expect(status()).toHaveTextContent(`Es el pedazo ${piece}, con 2 comparaciones.`);
  });
});
