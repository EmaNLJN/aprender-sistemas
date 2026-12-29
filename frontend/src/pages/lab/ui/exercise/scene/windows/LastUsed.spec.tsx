import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import LastUsed from './LastUsed';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');
const listed = () => screen.getAllByRole('listitem').map((item) => item.textContent);

describe('LastUsed', () => {
  it('brings the window to the front, and keeps the order of the others', async () => {
    const user = userEvent.setup();
    render(<LastUsed />);
    expect(listed()).toEqual(['Primera: 2', 'en orden: 2 5 1 4 3', 'Ultima: 3']);
    await user.click(press('Usar la 1'));

    expect(status()).toHaveTextContent(
      'La 1 pasó adelante de todo. Se cambiaron 6 direcciones, y no se copió ninguna ventana.',
    );
    expect(listed()).toEqual(['Primera: 1', 'en orden: 1 2 5 4 3', 'Ultima: 3']);
  });

  it('gives the desk another last one when the last one moves', async () => {
    const user = userEvent.setup();
    render(<LastUsed />);
    await user.click(press('Usar la 3'));

    expect(status()).toHaveTextContent('La 3 pasó adelante de todo. Ahora la última es la 4.');
    expect(listed()).toEqual(['Primera: 3', 'en orden: 3 2 5 1 4', 'Ultima: 4']);
  });

  it('does nothing with the one that is already first', async () => {
    const user = userEvent.setup();
    render(<LastUsed />);
    await user.click(press('Usar la 2'));

    expect(status()).toHaveTextContent('La 2 ya era la primera: no hay nada que cambiar.');
    expect(listed()[0]).toBe('Primera: 2');
  });
});
