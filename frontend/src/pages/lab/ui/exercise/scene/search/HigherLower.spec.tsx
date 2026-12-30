import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { status, tap } from '../playing';
import HigherLower from './HigherLower';

const MIDDLE = 'Decir el del medio';
const FIRST = 'Decir el primero';

describe('HigherLower', () => {
  it('throws away half of the numbers with each answer', async () => {
    const user = userEvent.setup();
    render(<HigherLower />);
    await tap(user, MIDDLE);
    expect(status()).toHaveTextContent('Dijiste el 50: más alto. Quedan del 51 al 100, son 50.');
    await tap(user, MIDDLE);
    expect(status()).toHaveTextContent('Dijiste el 75: más bajo. Quedan del 51 al 74, son 24.');
    expect(screen.getByText(/^Van 2 intentos\./)).toBeInTheDocument();
  });

  it.each(['Empezar de nuevo', '91'])('starts the game over with %s', async (name) => {
    const user = userEvent.setup();
    render(<HigherLower />);
    await tap(user, MIDDLE, MIDDLE, name);
    expect(status()).toHaveTextContent(
      /^El secreto es el (68|91)\. Hacé de cuenta que no lo sabés\.$/,
    );
    expect(screen.getByText(/^Van 0 intentos\./)).toBeInTheDocument();

    await tap(user, MIDDLE);
    expect(status()).toHaveTextContent('Dijiste el 50: más alto.');
  });

  it('throws away only one with the first one', async () => {
    const user = userEvent.setup();
    render(<HigherLower />);
    await tap(user, FIRST);

    expect(status()).toHaveTextContent('Dijiste el 1: más alto. Quedan del 2 al 100, son 99.');
  });

  it.each([
    ['68', 4],
    ['57', 6],
    ['91', 5],
  ])('finds the %s in as many attempts as the exercise', async (secret, attempts) => {
    const user = userEvent.setup();
    render(<HigherLower />);
    await tap(user, secret);
    for (let attempt = 0; attempt < attempts; attempt += 1) await tap(user, MIDDLE);

    expect(status()).toHaveTextContent(
      `Dijiste el ${secret}: ese. Lo adivinaste en el intento ${attempts}.`,
    );
    await tap(user, MIDDLE);
    expect(status()).toHaveTextContent('Ya lo adivinaste. Elegí otro secreto, o empezá de nuevo.');
  });
});
