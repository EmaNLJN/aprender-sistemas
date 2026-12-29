import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import KeyLock from './KeyLock';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');

describe('KeyLock', () => {
  it('opens with the same key that closed it', async () => {
    const user = userEvent.setup();
    render(<KeyLock />);
    await user.click(press('Pasar por la llave'));
    expect(status()).toHaveTextContent('El 72 pasó por la llave 20, y quedó 92.');

    await user.click(press('Pasar por la llave'));
    expect(status()).toHaveTextContent('El 92 pasó por la llave 20, y quedó 72.');
  });

  it('does not open with another key', async () => {
    const user = userEvent.setup();
    render(<KeyLock />);
    await user.click(press('Pasar por la llave'));
    await user.click(screen.getByRole('switch', { name: 'Cable de 8 de la llave' }));
    expect(status()).toHaveTextContent('La llave ahora es 28. El mensaje sigue en 92.');
    await user.click(press('Pasar por la llave'));

    expect(status()).toHaveTextContent('El 92 pasó por la llave 28, y quedó 64.');
  });
});
