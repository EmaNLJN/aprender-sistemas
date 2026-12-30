import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import CheckPage from './CheckPage';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');
const listed = () => screen.getAllByRole('listitem').map((item) => item.textContent);

async function tap(user: ReturnType<typeof userEvent.setup>, ...names: string[]) {
  for (const name of names) await user.click(press(name));
}

const UP = 'Juntar con la vecina';

describe('CheckPage', () => {
  it('gets to the published root with the real page', async () => {
    const user = userEvent.setup();
    render(<CheckPage />);
    expect(listed()).toEqual(['tu huella: 64', 'vecinas: 17 659', 'raíz publicada: 232']);
    await tap(user, UP);
    expect(status()).toHaveTextContent('La vecina, 17, está a la derecha: juntas dan 992.');
    await tap(user, UP);

    expect(status()).toHaveTextContent(
      'La vecina, 659, está a la izquierda: juntas dan 232. Es la raíz publicada: la página es auténtica.',
    );
  });

  it('does not get there with a false one', async () => {
    const user = userEvent.setup();
    render(<CheckPage />);
    await tap(user, 'una falsa', UP, UP);

    expect(status()).toHaveTextContent(
      'juntas dan 263. La raíz publicada es 232: la página no es auténtica.',
    );
    await tap(user, 'Otra vez');
    expect(listed()[0]).toBe('tu huella: 65');
  });

  it.each(['0', '1', '3'])('also works with the page %s', async (page) => {
    const user = userEvent.setup();
    render(<CheckPage />);
    await tap(user, page, UP, UP);

    expect(status()).toHaveTextContent('la página es auténtica.');
  });
});
