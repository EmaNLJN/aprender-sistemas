import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { listed, status, tap } from '../playing';
import HotPotato from './HotPotato';
import { startRound, step } from './hot-potato';

const NEXT = 'Seguir';

describe('HotPotato', () => {
  it('sends to the end whoever passes the potato, and takes out who has it', async () => {
    const user = userEvent.setup();
    render(<HotPotato />);
    await tap(user, NEXT);
    expect(status()).toHaveTextContent(
      'El 4 pasó la papa, y volvió al final. Ahora la tiene el 8.',
    );
    expect(listed()).toEqual(['en la fila: 8 2 9 5 4', 'pases: 1 de 2']);
    await tap(user, NEXT, NEXT);

    expect(status()).toHaveTextContent(
      'La música se detuvo: sale el 2. Ahora la papa la tiene el 9.',
    );
    expect(listed()).toEqual(['en la fila: 9 5 4 8', 'pases: 0 de 2']);
  });

  it('ends with the last one, and starts again', async () => {
    const user = userEvent.setup();
    render(<HotPotato />);
    await tap(user, 'uno');
    for (let turn = 0; turn < 8; turn += 1) await tap(user, NEXT);
    expect(status()).toHaveTextContent('Queda una sola persona: gana el 2.');

    await tap(user, 'Otra vez');
    expect(status()).toHaveTextContent('El 4 tiene la papa.');
    expect(listed()).toEqual(['en la fila: 4 8 2 9 5', 'pases: 0 de 1']);
  });

  it('starts the round over with other passes', async () => {
    const user = userEvent.setup();
    render(<HotPotato />);
    await tap(user, NEXT, NEXT, 'tres');

    expect(status()).toHaveTextContent('El 4 tiene la papa.');
    expect(listed()).toEqual(['en la fila: 4 8 2 9 5', 'pases: 0 de 3']);
  });

  it.each([
    [1, 2],
    [2, 9],
    [3, 4],
  ])('wins who the exercise says with %i passes', (passes, winner) => {
    let round = startRound(passes);
    while (!round.over) round = step(round);

    expect(round.line).toEqual([winner]);
  });
});
