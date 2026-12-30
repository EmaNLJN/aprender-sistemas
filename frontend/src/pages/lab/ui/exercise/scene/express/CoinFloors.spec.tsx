import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import CoinFloors from './CoinFloors';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');
const listed = () => screen.getAllByRole('listitem').map((item) => item.textContent);

async function tap(user: ReturnType<typeof userEvent.setup>, ...names: string[]) {
  for (const name of names) await user.click(press(name));
}

describe('CoinFloors', () => {
  it('adds a way with each head, and goes to the next floor with a tail', async () => {
    const user = userEvent.setup();
    render(<CoinFloors />);
    await tap(user, 'Cara');
    expect(status()).toHaveTextContent(
      'Cara: en el piso 1 también para el ascensor 2. Se vuelve a tirar.',
    );
    await tap(user, 'Ceca');
    expect(status()).toHaveTextContent('Ceca: al piso 1 llegan 2 caminos. Ahora, el piso 2.');
    await tap(user, 'Ceca');
    expect(status()).toHaveTextContent('Ceca: al piso 2 llega 1 camino. Ahora, el piso 3.');

    expect(listed()).toEqual([
      'piso 1: 2',
      'piso 2: 1',
      'piso 3: –',
      'piso 4: –',
      'piso 5: –',
      'piso 6: –',
    ]);
  });

  it('has six floors', async () => {
    const user = userEvent.setup();
    render(<CoinFloors />);
    for (let floor = 0; floor < 6; floor += 1) await tap(user, 'Ceca');
    expect(status()).toHaveTextContent('Ya están los seis pisos.');
    await tap(user, 'Cara');
    expect(status()).toHaveTextContent('Ya están los seis pisos: no hace falta tirar más.');
    await tap(user, 'Empezar de nuevo');

    expect(listed()[0]).toBe('piso 1: –');
  });
});
