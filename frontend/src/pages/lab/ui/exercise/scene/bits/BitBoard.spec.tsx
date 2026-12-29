import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import BitBoard from './BitBoard';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');
const cable = (value: number) => screen.getByRole('switch', { name: `Cable de ${value}` });

describe('BitBoard', () => {
  it('adds what each lit wire is worth', async () => {
    const user = userEvent.setup();
    render(<BitBoard question="" />);
    expect(status()).toHaveTextContent('8 + 4: vale 12.');

    await user.click(cable(1));
    expect(status()).toHaveTextContent('8 + 4 + 1: vale 13.');
    await user.click(cable(8));
    await user.click(cable(4));
    await user.click(cable(1));
    expect(status()).toHaveTextContent('Están todos apagados: vale 0.');
  });

  it('moves every wire at once, and says when a lit one falls', async () => {
    const user = userEvent.setup();
    render(<BitBoard question="" />);
    await user.click(press('Correr a la derecha'));
    expect(status()).toHaveTextContent('Se corrieron un lugar a la derecha: 12 pasó a 6.');
    await user.click(press('Correr a la derecha'));
    await user.click(press('Correr a la derecha'));
    expect(status()).toHaveTextContent('Se cayó un cable prendido: 3 pasó a 1.');

    await user.click(press('Correr a la izquierda'));
    expect(cable(2)).toBeChecked();
    expect(cable(1)).not.toBeChecked();
  });

  it('loses the first wire when it moves to the left', async () => {
    const user = userEvent.setup();
    render(<BitBoard question="" />);
    await user.click(cable(128));
    await user.click(press('Correr a la izquierda'));

    expect(status()).toHaveTextContent('Se cayó un cable prendido: 140 pasó a 24.');
  });
});
