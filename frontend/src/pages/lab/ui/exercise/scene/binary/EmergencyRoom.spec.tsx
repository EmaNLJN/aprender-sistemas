import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { listed, status, tap } from '../playing';
import EmergencyRoom from './EmergencyRoom';
import { arrive, compare, FIRST_ROOM } from './emergency-room';

const COMPARE = 'Comparar con quien tiene arriba';

describe('EmergencyRoom', () => {
  it('goes up while it is more urgent', async () => {
    const user = userEvent.setup();
    render(<EmergencyRoom />);
    await tap(user, 'Llega un 7');
    expect(status()).toHaveTextContent(
      'Llegó un 7: se anota en el lugar 5. Arriba tiene al 4, en el lugar 2.',
    );
    await tap(user, COMPARE);
    expect(status()).toHaveTextContent(
      'El 7 es más urgente que el 4: cambian de lugar. Ahora está en el lugar 2.',
    );
    await tap(user, COMPARE);

    expect(status()).toHaveTextContent('El 7 no es más urgente que el 9: se queda en el lugar 2.');
    expect(listed()).toEqual(['0: 9', '1: 6', '2: 7', '3: 5', '4: 2', '5: 4']);
  });

  it('stops at the top', async () => {
    const user = userEvent.setup();
    render(<EmergencyRoom />);
    await tap(user, 'Llega un 10', COMPARE, COMPARE);

    expect(status()).toHaveTextContent(
      'El 10 es más urgente que el 9: cambian de lugar. Llegó arriba de todo.',
    );
    expect(listed()[0]).toBe('0: 10');
  });

  it('does not go over somebody with the same urgency', async () => {
    const user = userEvent.setup();
    render(<EmergencyRoom />);
    await tap(user, 'Llega un 4', COMPARE);

    expect(status()).toHaveTextContent('El 4 no es más urgente que el 4: se queda en el lugar 5.');
  });

  it('settles one before the next arrives', async () => {
    const user = userEvent.setup();
    render(<EmergencyRoom />);
    await tap(user, COMPARE);
    expect(status()).toHaveTextContent('No hay nadie acomodándose.');
    await tap(user, 'Llega un 1', 'Llega un 10');

    expect(status()).toHaveTextContent('Primero tiene que acomodarse el 1.');
  });

  it('is full with seven', async () => {
    const user = userEvent.setup();
    render(<EmergencyRoom />);
    await tap(user, 'Llega un 1', COMPARE, 'Llega un 1', COMPARE, 'Llega un 1');

    expect(status()).toHaveTextContent('En este dibujo entran siete.');
    await tap(user, COMPARE);
    expect(status()).toHaveTextContent(
      'No hay nadie acomodándose. Ya llegaron las siete que entran.',
    );
    await tap(user, 'Empezar de nuevo');
    expect(listed()).toHaveLength(5);
  });

  it('never leaves anybody under somebody less urgent', () => {
    for (const first of [1, 4, 7, 10])
      for (const second of [1, 4, 7, 10]) {
        let room = FIRST_ROOM;
        for (const urgency of [first, second]) {
          room = arrive(room, urgency);
          while (room.climbing !== null) room = compare(room);
        }
        const { places } = room;

        expect(
          places.every(
            (urgency, place) => place === 0 || urgency <= places[Math.floor((place - 1) / 2)],
          ),
        ).toBe(true);
      }
  });
});
