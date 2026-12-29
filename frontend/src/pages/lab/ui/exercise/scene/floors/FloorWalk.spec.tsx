import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import FloorWalk from './FloorWalk';
import { GO_BUILDING, RUST_BUILDING } from './floor-walk';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');
const LOOK = 'Mirar el renglón';

describe('FloorWalk', () => {
  it('goes from one table to the next, down to the frame', async () => {
    const user = userEvent.setup();
    render(<FloorWalk building={RUST_BUILDING} />);
    await user.click(press(LOOK));
    expect(status()).toHaveTextContent(
      'Primer piso, tabla 0: el renglón 0 dice 1. Hay que seguir en la tabla 1.',
    );
    await user.click(press(LOOK));
    expect(status()).toHaveTextContent(
      'Segundo piso, tabla 1: el renglón 1 dice 3. Hay que seguir en la tabla 3.',
    );
    await user.click(press(LOOK));
    expect(status()).toHaveTextContent(
      'Tercer piso, tabla 3: el renglón 2 dice 6. Ése es el marco, y el lugar es el 7.',
    );

    expect(press('Otra vez')).toHaveFocus();
  });

  it('stops where the way is cut', async () => {
    const user = userEvent.setup();
    render(<FloorWalk building={RUST_BUILDING} />);
    await user.click(press('00 11 00 0000'));
    await user.click(press(LOOK));
    await user.click(press(LOOK));

    expect(status()).toHaveTextContent(
      'Segundo piso, tabla 1: el renglón 3 dice 0. Por ahí no hay nada: el camino se corta.',
    );
    expect(press('Otra vez')).toBeInTheDocument();
  });

  it('may also be cut in the last floor', async () => {
    const user = userEvent.setup();
    render(<FloorWalk building={RUST_BUILDING} />);
    await user.click(press('10 00 11 0000'));
    for (let floor = 0; floor < 3; floor += 1) await user.click(press(LOOK));

    expect(status()).toHaveTextContent(
      'Tercer piso, tabla 4: el renglón 3 dice 0. Por ahí no hay nada: el camino se corta.',
    );
  });

  it('does not say what a table has before looking at it', async () => {
    const user = userEvent.setup();
    render(<FloorWalk building={RUST_BUILDING} />);
    const rows = () => screen.getAllByRole('listitem').map((row) => row.textContent);
    expect(rows()).toEqual(['renglón 0: –', 'renglón 1: –', 'renglón 2: –', 'renglón 3: –']);

    await user.click(press(LOOK));
    expect(rows()).toEqual(['renglón 0: 1', 'renglón 1: 0', 'renglón 2: 2', 'renglón 3: 0']);
  });

  it('counts every reading of the memory in Go, the one of the datum too', async () => {
    const user = userEvent.setup();
    render(<FloorWalk building={GO_BUILDING} />);
    await user.click(press(LOOK));
    expect(status()).toHaveTextContent(
      'Lectura 1, casillero 16: dice 20. Ahí empieza la otra tabla.',
    );
    await user.click(press(LOOK));
    expect(status()).toHaveTextContent('Lectura 2, casillero 21: dice 48. Ahí empieza el marco.');
    await user.click(press(LOOK));
    expect(status()).toHaveTextContent('Lectura 3, casillero 51: dice 151. Ése es el dato.');
  });

  it.each([
    ['01 00 0000', 1],
    ['11 10 0000', 2],
  ])('cuts the way of %s after %i readings', async (address, readings) => {
    const user = userEvent.setup();
    render(<FloorWalk building={GO_BUILDING} />);
    await user.click(press(address));
    for (let reading = 0; reading < readings; reading += 1) await user.click(press(LOOK));

    expect(status()).toHaveTextContent(new RegExp(`^Lectura ${readings}, .*el camino se corta`));
    expect(press('Otra vez')).toBeInTheDocument();
  });
});
