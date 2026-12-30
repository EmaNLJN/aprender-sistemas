import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import SortedAgenda from './SortedAgenda';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');
const listed = () => screen.getAllByRole('listitem').map((item) => item.textContent);

async function tap(user: ReturnType<typeof userEvent.setup>, ...names: string[]) {
  for (const name of names) await user.click(press(name));
}

const DOWN = 'Comparar y bajar';

describe('SortedAgenda', () => {
  it('goes down to an empty place, and moves nobody', async () => {
    const user = userEvent.setup();
    render(<SortedAgenda />);
    await tap(user, 'iris', DOWN);
    expect(status()).toHaveTextContent(
      'iris viene antes que nora: baja a la izquierda, al lugar 1.',
    );
    await tap(user, DOWN);
    expect(status()).toHaveTextContent(
      'iris viene después que hugo: baja a la derecha, al lugar 4.',
    );
    await tap(user, DOWN);

    expect(status()).toHaveTextContent('En el lugar 4 no hay nadie: iris se queda ahí.');
    expect(listed()).toEqual(['0: nora', '1: hugo', '2: sara', '4: iris']);
  });

  it('ends in another place when somebody was there', async () => {
    const user = userEvent.setup();
    render(<SortedAgenda />);
    await tap(user, 'beto', DOWN, DOWN, DOWN, 'ada', DOWN, DOWN, DOWN, DOWN);

    expect(status()).toHaveTextContent('En el lugar 7 no hay nadie: ada se queda ahí.');
  });

  it('finds the one that was already there', async () => {
    const user = userEvent.setup();
    render(<SortedAgenda />);
    await tap(user, 'teo', DOWN, DOWN, DOWN, 'teo', DOWN, DOWN, DOWN);

    expect(status()).toHaveTextContent('teo ya estaba, en el lugar 6.');
  });

  it('needs somebody to go down', async () => {
    const user = userEvent.setup();
    render(<SortedAgenda />);
    await tap(user, DOWN);

    expect(status()).toHaveTextContent('Elegí a quién anotar.');
  });
});
