import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { listed, status, tap } from '../playing';
import SortedAgenda from './SortedAgenda';

const DOWN = 'Comparar y bajar';

describe('SortedAgenda', () => {
  it('goes down to an empty place, and moves nobody', async () => {
    const user = userEvent.setup();
    render(<SortedAgenda />);
    await tap(user, 'Anotar a iris', DOWN);
    expect(status()).toHaveTextContent(
      'iris viene antes que nora: baja a la izquierda, al lugar 1.',
    );
    await tap(user, DOWN);
    expect(status()).toHaveTextContent(
      'iris viene después que hugo: baja a la derecha, al lugar 4.',
    );
    await tap(user, DOWN);

    expect(status()).toHaveTextContent(
      'El lugar 4 no existía, y la lista se alargó: iris se queda ahí. Los demás no se movieron.',
    );
    expect(listed()).toEqual(['0: nora', '1: hugo', '2: sara', '3: vacío', '4: iris']);
  });

  it('ends in another place when somebody was there', async () => {
    const user = userEvent.setup();
    render(<SortedAgenda />);
    await tap(user, 'Anotar a beto', DOWN, DOWN, DOWN, 'Anotar a ada', DOWN, DOWN, DOWN, DOWN);

    expect(status()).toHaveTextContent(
      'El lugar 7 no existía, y la lista se alargó: ada se queda ahí.',
    );
  });

  it('finds the one that was already there', async () => {
    const user = userEvent.setup();
    render(<SortedAgenda />);
    await tap(user, 'Anotar a teo', DOWN, DOWN, DOWN, 'Anotar a teo', DOWN, DOWN, DOWN);

    expect(status()).toHaveTextContent('teo ya estaba, en el lugar 6.');
  });

  it('uses a place that was already there, empty', async () => {
    const user = userEvent.setup();
    render(<SortedAgenda />);
    await tap(user, 'Anotar a iris', DOWN, DOWN, DOWN, 'Anotar a beto', DOWN, DOWN, DOWN);

    expect(status()).toHaveTextContent('En el lugar 3 no hay nadie: beto se queda ahí.');
    expect(listed()).toEqual(['0: nora', '1: hugo', '2: sara', '3: beto', '4: iris']);
  });

  it('starts from the top with somebody else, and needs somebody to go down', async () => {
    const user = userEvent.setup();
    render(<SortedAgenda />);
    await tap(user, 'Anotar a iris', DOWN, 'Anotar a teo');
    expect(status()).toHaveTextContent('teo empieza en el lugar 0, donde está nora.');

    await tap(user, 'Empezar de nuevo');
    expect(status()).toHaveTextContent('La agenda tiene tres nombres.');
    await tap(user, DOWN);
    expect(status()).toHaveTextContent(/^Elegí a quién anotar\.$/);
  });
});
