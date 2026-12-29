import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import TurnAround from './TurnAround';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');
const listed = () => screen.getAllByRole('listitem').map((item) => item.textContent);

const PASS = 'Pasar el primero';

describe('TurnAround', () => {
  it('moves one link at a time to the front of the other chain', async () => {
    const user = userEvent.setup();
    render(<TurnAround />);
    await user.click(press(PASS));
    expect(status()).toHaveTextContent(
      'El 7 se desenganchó de origen, y quedó adelante en destino.',
    );
    await user.click(press(PASS));

    expect(status()).toHaveTextContent(
      'El 2 se desenganchó de origen, y quedó adelante en destino.',
    );
    expect(listed()).toEqual(['origen: 9 → 4', 'destino: 2 → 7']);
  });

  it('ends when nothing is left, and twice gives the first chain back', async () => {
    const user = userEvent.setup();
    render(<TurnAround />);
    for (let link = 0; link < 4; link += 1) await user.click(press(PASS));
    expect(status()).toHaveTextContent('origen quedó vacía: la cadena ya está dada vuelta.');
    expect(listed()).toEqual(['origen: vacía', 'destino: 4 → 9 → 2 → 7']);

    await user.click(press('Darla vuelta otra vez'));
    expect(listed()).toEqual(['origen: 4 → 9 → 2 → 7', 'destino: vacía']);
    expect(press(PASS)).toHaveFocus();
    for (let link = 0; link < 4; link += 1) await user.click(press(PASS));
    expect(listed()[1]).toBe('destino: 7 → 2 → 9 → 4');
  });
});
