import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import Mobile from './Mobile';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');
const listed = () => screen.getAllByRole('listitem').map((item) => item.textContent);

async function tap(user: ReturnType<typeof userEvent.setup>, ...names: string[]) {
  for (const name of names) await user.click(press(name));
}

describe('Mobile', () => {
  it('measures one more than the tallest of the two sides', async () => {
    const user = userEvent.setup();
    render(<Mobile />);
    expect(status()).toHaveTextContent('Del techo cuelga sólo la varilla 1: mide 1.');
    await tap(user, 'Varilla 2', 'Varilla 3', 'Varilla 4');
    expect(status()).toHaveTextContent('Colgaste la 4, a la izquierda de la 2. Ahora la 1 mide 3.');
    expect(listed()).toEqual(['1: 3', '2: 2', '3: 1', '4: 1', '5: –', '6: –', '7: –']);
    await tap(user, 'Varilla 7', 'Varilla 6');

    expect(listed()).toEqual(['1: 4', '2: 3', '3: 2', '4: 2', '5: –', '6: 1', '7: 1']);
  });

  it('takes down everything that hung from it', async () => {
    const user = userEvent.setup();
    render(<Mobile />);
    await tap(user, 'Varilla 2', 'Varilla 4', 'Varilla 6', 'Varilla 2');

    expect(status()).toHaveTextContent(
      'Descolgaste la 2, y con ella la 4 y la 6. Ahora la 1 mide 1.',
    );
    expect(press('Varilla 4')).toHaveAttribute('aria-pressed', 'false');
  });

  it('needs the one that holds it', async () => {
    const user = userEvent.setup();
    render(<Mobile />);
    await tap(user, 'Varilla 6');

    expect(status()).toHaveTextContent('La 6 cuelga de la 4, y la 4 no está.');
    expect(listed()[5]).toBe('6: –');
  });
});
