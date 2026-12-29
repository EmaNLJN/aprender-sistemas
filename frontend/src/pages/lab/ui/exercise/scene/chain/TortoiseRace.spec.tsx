import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import TortoiseRace from './TortoiseRace';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');

const STEP = 'Dar un paso';

async function walk(user: ReturnType<typeof userEvent.setup>, steps: number) {
  for (let step = 0; step < steps; step += 1) await user.click(press(STEP));
}

describe('TortoiseRace', () => {
  it('sends the hare to the end when the list ends', async () => {
    const user = userEvent.setup();
    render(<TortoiseRace />);
    await walk(user, 2);
    expect(status()).toHaveTextContent('La tortuga está en la 3, y la liebre, en la 5.');
    await walk(user, 1);

    expect(status()).toHaveTextContent(
      'Después de la 6 no viene ninguna: la liebre llegó al final. La lista termina.',
    );
    await user.click(press('Otra vez'));
    expect(status()).toHaveTextContent('La tortuga y la liebre salen de la 1.');
    expect(press(STEP)).toHaveFocus();
  });

  it.each([
    ['la 3', 4, 5],
    ['la 1', 6, 1],
  ])('makes them meet when %s comes after the last one', async (list, steps, meeting) => {
    const user = userEvent.setup();
    render(<TortoiseRace />);
    await user.click(press(list));
    await walk(user, steps);

    expect(status()).toHaveTextContent(`Las dos están en la ${meeting}: la lista da vueltas.`);
    expect(screen.getByText(new RegExp(`^Van ${steps} pasos`))).toBeInTheDocument();
  });

  it('starts the race again in another list', async () => {
    const user = userEvent.setup();
    render(<TortoiseRace />);
    await walk(user, 2);
    await user.click(press('la 1'));

    expect(status()).toHaveTextContent('La tortuga y la liebre salen de la 1.');
    expect(press('la 1')).toHaveAttribute('aria-pressed', 'true');
    expect(press('ninguna')).toHaveAttribute('aria-pressed', 'false');
  });
});
