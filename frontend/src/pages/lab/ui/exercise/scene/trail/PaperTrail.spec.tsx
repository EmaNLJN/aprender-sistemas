import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import PaperTrail from './PaperTrail';
import { GO_TRAIL, RUST_TRAIL } from './paper-trail';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');

const FOLLOW = 'Seguir el papel';

describe('PaperTrail', () => {
  it('goes to the house that the paper says', async () => {
    const user = userEvent.setup();
    render(<PaperTrail trail={RUST_TRAIL} />);
    expect(status()).toHaveTextContent('Estás en la casa 1. Adentro hay un 4.');
    await user.click(press(FOLLOW));
    expect(status()).toHaveTextContent('El papel decía 4: fuiste a la casa 4. Adentro hay un 2.');
    await user.click(press(FOLLOW));

    expect(status()).toHaveTextContent('El papel decía 2: fuiste a la casa 2. Adentro hay un 0.');
    expect(screen.getByText(/^Seguiste 2 papeles\./)).toBeInTheDocument();
  });

  it('stays when the number is not a house of the street', async () => {
    const user = userEvent.setup();
    render(<PaperTrail trail={RUST_TRAIL} />);
    await user.click(press('7'));
    await user.click(press(FOLLOW));
    expect(status()).toHaveTextContent('El papel decía 5: fuiste a la casa 5. Adentro hay un 9.');
    await user.click(press(FOLLOW));

    expect(status()).toHaveTextContent(
      'No hay casa 9: la calle termina en la 7. Ese 9 no es un papel, es un dato.',
    );
    expect(screen.getByText(/^Seguiste 1 papel\./)).toBeInTheDocument();
  });

  it('starts again from the house that is chosen', async () => {
    const user = userEvent.setup();
    render(<PaperTrail trail={RUST_TRAIL} />);
    await user.click(press(FOLLOW));
    await user.click(press('6'));

    expect(status()).toHaveTextContent('Estás en la casa 6. Adentro hay un 3.');
    expect(screen.queryByText(/^Seguiste/)).toBeNull();
  });

  it('finds the treasure in Go where the paper says 0', async () => {
    const user = userEvent.setup();
    render(<PaperTrail trail={GO_TRAIL} />);
    expect(screen.queryByRole('button', { name: '0' })).toBeNull();
    await user.click(press('8'));
    await user.click(press(FOLLOW));
    await user.click(press(FOLLOW));
    expect(status()).toHaveTextContent(
      'El papel decía 2: fuiste al casillero 2. Su papel dice 0: el tesoro está acá.',
    );
    await user.click(press(FOLLOW));

    expect(status()).toHaveTextContent(
      'Un 0 no manda a ningún lado: el tesoro está en el casillero 2.',
    );
    expect(screen.getByText(/^Seguiste 2 papeles\./)).toBeInTheDocument();
  });
});
