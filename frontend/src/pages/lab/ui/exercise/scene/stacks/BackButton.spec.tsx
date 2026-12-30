import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import BackButton from './BackButton';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');
const listed = () => screen.getAllByRole('listitem').map((item) => item.textContent);

async function tap(user: ReturnType<typeof userEvent.setup>, ...names: string[]) {
  for (const name of names) await user.click(press(name));
}

describe('BackButton', () => {
  it('goes back to the page that was open before', async () => {
    const user = userEvent.setup();
    render(<BackButton />);
    await tap(user, 'recetas', 'mapa');
    expect(status()).toHaveTextContent('Abriste mapa: va arriba de todo.');
    expect(listed()).toEqual(['historial: portada recetas mapa', 'estás en: mapa']);

    await tap(user, 'atrás');
    expect(status()).toHaveTextContent('Salió mapa. Quedaste en recetas.');
    await tap(user, 'radio', 'atrás', 'atrás');
    expect(listed()).toEqual(['historial: portada', 'estás en: portada']);
  });

  it('cannot go back from the first one', async () => {
    const user = userEvent.setup();
    render(<BackButton />);
    await tap(user, 'atrás');

    expect(status()).toHaveTextContent('No hay a dónde volver: sólo queda portada.');
    expect(listed()[0]).toBe('historial: portada');
  });

  it('opens the same page twice', async () => {
    const user = userEvent.setup();
    render(<BackButton />);
    await tap(user, 'mapa', 'mapa');

    expect(listed()[0]).toBe('historial: portada mapa mapa');
  });
});
