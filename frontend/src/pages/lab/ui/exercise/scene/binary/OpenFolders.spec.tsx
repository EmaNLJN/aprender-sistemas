import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { listed, status, tap } from '../playing';
import OpenFolders from './OpenFolders';

const OPEN = 'Abrir la de arriba';

describe('OpenFolders', () => {
  it('opens first what was noted last', async () => {
    const user = userEvent.setup();
    render(<OpenFolders />);
    await tap(user, 'la izquierda', OPEN);
    expect(status()).toHaveTextContent(
      'Abriste viaje. Adentro hay dos: anotaste hotel, y después fotos.',
    );
    expect(listed()).toEqual(['pila: 1 hotel, 2 fotos', 'abiertas: viaje']);
    await tap(user, OPEN);

    expect(listed()[1]).toBe('abiertas: viaje fotos');
  });

  it('changes the order with what is noted first', async () => {
    const user = userEvent.setup();
    render(<OpenFolders />);
    await tap(user, 'la derecha', OPEN, OPEN, OPEN, OPEN, OPEN, OPEN);

    expect(status()).toHaveTextContent(
      'Abriste playa. Adentro no hay ninguna. La pila quedó vacía: ya se abrieron todas.',
    );
    expect(listed()).toEqual(['pila: vacía', 'abiertas: viaje hotel mapa llaves fotos playa']);
    await tap(user, 'Otra vez', OPEN);
    expect(listed()).toEqual(['pila: 2 fotos, 1 hotel', 'abiertas: viaje']);
  });

  it('starts over when the order of the notes changes', async () => {
    const user = userEvent.setup();
    render(<OpenFolders />);
    await tap(user, OPEN, OPEN, 'la derecha');

    expect(listed()).toEqual(['pila: 0 viaje', 'abiertas: ninguna']);
  });
});
