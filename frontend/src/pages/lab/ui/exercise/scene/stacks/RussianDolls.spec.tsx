import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import RussianDolls from './RussianDolls';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');
const listed = () => screen.getAllByRole('listitem').map((item) => item.textContent);

async function tap(user: ReturnType<typeof userEvent.setup>, ...names: string[]) {
  for (const name of names) await user.click(press(name));
}

const OPEN = 'Abrir la que sigue';

describe('RussianDolls', () => {
  it('closes them the other way round', async () => {
    const user = userEvent.setup();
    render(<RussianDolls />);
    await tap(user, OPEN, OPEN);
    expect(status()).toHaveTextContent('Abriste la 3. Es la última: está arriba de la pila.');
    expect(listed()).toEqual(['abiertas: 4 3', 'bien: true']);

    await tap(user, 'Cerrar la 3');
    expect(status()).toHaveTextContent('Cerraste la 3. Ahora arriba está la 4.');
    await tap(user, 'Cerrar la 4');
    expect(status()).toHaveTextContent(
      'Cerraste la 4. No queda ninguna abierta: están bien guardadas.',
    );
    expect(listed()).toEqual(['abiertas: ninguna', 'bien: true']);
  });

  it('does not forget a mistake', async () => {
    const user = userEvent.setup();
    render(<RussianDolls />);
    await tap(user, OPEN, OPEN, 'Cerrar la 4');
    expect(status()).toHaveTextContent(
      'Arriba de la pila está la 3, y no la 4: el orden está mal.',
    );
    expect(listed()).toEqual(['abiertas: 4 3', 'bien: false']);

    await tap(user, 'Cerrar la 3', 'Cerrar la 4');
    expect(status()).toHaveTextContent(
      'Cerraste la 4. No queda ninguna abierta, pero hubo un error: no están bien guardadas.',
    );
    await tap(user, 'Empezar de nuevo');
    expect(listed()).toEqual(['abiertas: ninguna', 'bien: true']);
  });

  it('is a mistake to close one when none is open', async () => {
    const user = userEvent.setup();
    render(<RussianDolls />);
    await tap(user, 'Cerrar la 2');

    expect(status()).toHaveTextContent('No hay ninguna abierta: el orden está mal.');
    expect(listed()[1]).toBe('bien: false');
  });

  it('has nothing inside the smallest one', async () => {
    const user = userEvent.setup();
    render(<RussianDolls />);
    await tap(user, OPEN, OPEN, OPEN, OPEN, OPEN);

    expect(status()).toHaveTextContent('Adentro de la 1 no hay otra.');
    expect(listed()[0]).toBe('abiertas: 4 3 2 1');
  });
});
