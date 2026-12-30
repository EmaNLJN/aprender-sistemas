import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import RedBlack from './RedBlack';
import { judge } from './red-black';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');
const listed = () => screen.getAllByRole('listitem').map((item) => item.textContent);

async function tap(user: ReturnType<typeof userEvent.setup>, ...names: string[]) {
  for (const name of names) await user.click(press(name));
}

describe('RedBlack', () => {
  it('counts the same black ones on every way when it is well painted', async () => {
    const user = userEvent.setup();
    render(<RedBlack />);
    await tap(user, 'Cartel 2', 'Cartel 6');

    expect(status()).toHaveTextContent(
      'Se cumplen las dos reglas: del 1 hasta el final se cruzan 2 carteles negros.',
    );
    expect(press('Cartel 2')).toHaveAttribute('aria-pressed', 'true');
    expect(listed()).toEqual([
      '1: negro',
      '2: rojo',
      '3: negro',
      '4: negro',
      '5: negro',
      '6: rojo',
    ]);
  });

  it('does not accept a red one under another', async () => {
    const user = userEvent.setup();
    render(<RedBlack />);
    await tap(user, 'Cartel 4', 'Cartel 6');

    expect(status()).toHaveTextContent(
      'El 4 es rojo, y lleva al 6, que también es rojo: no se cumple la primera regla.',
    );
  });

  it('starts all black, and that does not work', () => {
    render(<RedBlack />);

    expect(status()).toHaveTextContent(
      'Desde el 4 se cruza 1 cartel negro por la izquierda y 0 por la derecha: no se cumple la segunda regla.',
    );
  });

  it.each([
    [[2, 6], 2],
    [[1, 6], null],
    [[1, 2, 3], null],
    [[], null],
  ])('judges the red ones %j as the exercise', (red, blacks) => {
    expect(judge(red).blacks).toBe(blacks);
  });
});
