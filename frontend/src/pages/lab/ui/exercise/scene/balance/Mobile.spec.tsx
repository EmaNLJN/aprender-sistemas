import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { listed, press, status, tap } from '../playing';
import Mobile from './Mobile';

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

  it.each([
    [2, 'a la izquierda de la 1', []],
    [3, 'a la derecha de la 1', []],
    [4, 'a la izquierda de la 2', [2]],
    [5, 'a la derecha de la 2', [2]],
    [6, 'a la izquierda de la 4', [2, 4]],
    [7, 'a la derecha de la 3', [3]],
  ])('hangs the %i %s', async (rod, where, before) => {
    const user = userEvent.setup();
    render(<Mobile />);
    await tap(user, ...[...before, rod].map((name) => `Varilla ${name}`));

    expect(status()).toHaveTextContent(`Colgaste la ${rod}, ${where}.`);
  });

  it('needs the one that holds it', async () => {
    const user = userEvent.setup();
    render(<Mobile />);
    await tap(user, 'Varilla 6');

    expect(status()).toHaveTextContent('La 6 cuelga de la 4, y la 4 no está.');
    expect(listed()[5]).toBe('6: –');
  });
});
