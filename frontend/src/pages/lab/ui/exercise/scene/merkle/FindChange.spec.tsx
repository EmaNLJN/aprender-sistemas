import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { listed, status, tap } from '../playing';
import FindChange from './FindChange';
import { otherTree } from './find-change';

const COMPARE = 'Comparar las de la izquierda';

describe('FindChange', () => {
  it('goes down by the side that is different', async () => {
    const user = userEvent.setup();
    render(<FindChange />);
    expect(status()).toHaveTextContent(
      'Las raíces no coinciden, 232 y 184: algún pedazo es distinto.',
    );
    expect(listed()).toEqual([
      'mi árbol: 232, 659, 992, 21, 8, 64, 17',
      'el otro: 184, 690, 992, 22, 8, 64, 17',
    ]);
    await tap(user, '2', COMPARE);
    expect(status()).toHaveTextContent('659 y 659: coinciden. El cambio está a la derecha.');
    await tap(user, COMPARE);

    expect(status()).toHaveTextContent(
      'A la izquierda, 64 y 67: distintas. El cambio está ahí. Es el pedazo 2, con 2 comparaciones.',
    );
    await tap(user, 'Otra vez');
    expect(status()).toHaveTextContent('Las raíces no coinciden');
  });

  it.each([0, 1, 2, 3])('finds the piece %i with the same two comparisons', async (piece) => {
    const user = userEvent.setup();
    render(<FindChange />);
    await tap(user, String(piece), COMPARE, COMPARE);

    expect(status()).toHaveTextContent(`Es el pedazo ${piece}, con 2 comparaciones.`);
  });

  it('has a different root for each piece', () => {
    const roots = [0, 1, 2, 3].map((piece) => otherTree(piece)[0]);

    expect(roots).toEqual([184, 294, 325, 236]);
  });
});
