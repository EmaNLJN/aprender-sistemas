import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import ThreeLines from './ThreeLines';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');
const listed = () => screen.getAllByRole('listitem').map((item) => item.textContent);

async function tap(user: ReturnType<typeof userEvent.setup>, ...names: string[]) {
  for (const name of names) await user.click(press(name));
}

const TRAVEL = 'Seguir viaje';

describe('ThreeLines', () => {
  it('changes line when the next stop goes too far', async () => {
    const user = userEvent.setup();
    render(<ThreeLines />);
    await tap(user, TRAVEL);
    expect(status()).toHaveTextContent('La línea 3 para en la 22, que no se pasa: te detenés ahí.');
    await tap(user, TRAVEL);
    expect(status()).toHaveTextContent(
      'La línea 3 no tiene otra parada hasta la 41: cambiás a la 2.',
    );
    await tap(user, TRAVEL);

    expect(status()).toHaveTextContent('La línea 2 para en la 41: llegaste. Fueron 2 paradas.');
    await tap(user, 'Otra vez');
    expect(status()).toHaveTextContent('Salís de la 0 en la línea 3, y vas a la 41.');
  });

  it('ends in the last one that does not go too far when there is no such station', async () => {
    const user = userEvent.setup();
    render(<ThreeLines />);
    await tap(user, '20');
    for (let leg = 0; leg < 5; leg += 1) await tap(user, TRAVEL);

    expect(status()).toHaveTextContent(
      'La línea 1 no tiene otra parada hasta la 20. No hay estación 20: quedaste en la 15, con 2 paradas.',
    );
    expect(press('Otra vez')).toBeInTheDocument();
  });

  it('shows how many lines stop at each station', () => {
    render(<ThreeLines />);

    expect(listed()).toEqual(['0: 3', '4: 1', '9: 2', '15: 1', '22: 3', '30: 1', '37: 1', '41: 2']);
  });
});
