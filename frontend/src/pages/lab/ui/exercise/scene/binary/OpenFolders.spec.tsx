import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import OpenFolders from './OpenFolders';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');
const listed = () => screen.getAllByRole('listitem').map((item) => item.textContent);

async function tap(user: ReturnType<typeof userEvent.setup>, ...names: string[]) {
  for (const name of names) await user.click(press(name));
}

const OPEN = 'Abrir la de arriba';

describe('OpenFolders', () => {
  it('opens first what was noted last', async () => {
    const user = userEvent.setup();
    render(<OpenFolders />);
    await tap(user, 'la izquierda', OPEN);
    expect(status()).toHaveTextContent(
      'Abriste viaje. Adentro hay dos: anotaste hotel, y después fotos.',
    );
    expect(listed()).toEqual(['pila: hotel fotos', 'abiertas: viaje']);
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
    await tap(user, 'Otra vez');
    expect(listed()).toEqual(['pila: viaje', 'abiertas: ninguna']);
  });

  it('starts over when the order of the notes changes', async () => {
    const user = userEvent.setup();
    render(<OpenFolders />);
    await tap(user, OPEN, OPEN, 'la derecha');

    expect(listed()).toEqual(['pila: viaje', 'abiertas: ninguna']);
  });
});
