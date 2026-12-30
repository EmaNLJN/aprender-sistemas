import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import PriceRange from './PriceRange';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');

async function tap(user: ReturnType<typeof userEvent.setup>, ...names: string[]) {
  for (const name of names) await user.click(press(name));
}

const READ = 'Leer la página';

describe('PriceRange', () => {
  it('follows the next page while there may be more', async () => {
    const user = userEvent.setup();
    render(<PriceRange />);
    await tap(user, READ);
    expect(status()).toHaveTextContent(
      'Página 0: sirve el 10. El último es 10, menor que 45: sigue la página 2.',
    );
    await tap(user, READ);
    expect(status()).toHaveTextContent(
      'Página 2: sirven el 15, el 20 y el 25. El último es 25, menor que 45: sigue la página 3.',
    );
    await tap(user, READ);

    expect(status()).toHaveTextContent(
      'Página 3: sirven el 30 y el 45. El último es 45: más adelante no puede haber otro.',
    );
    expect(
      screen.getByText(/^Leíste 3 páginas\. Encontrados: 10 15 20 25 30 45\./),
    ).toBeInTheDocument();
    await tap(user, 'Otra vez');
    expect(status()).toHaveTextContent('El índice dice que el 10 está en la página 0.');
  });

  it('leaves out what goes too far', async () => {
    const user = userEvent.setup();
    render(<PriceRange />);
    await tap(user, 'hasta 20', READ, READ);

    expect(status()).toHaveTextContent(
      'Página 2: sirven el 15 y el 20. El último es 25: más adelante no puede haber otro.',
    );
  });

  it('ends when there are no more pages', async () => {
    const user = userEvent.setup();
    render(<PriceRange />);
    await tap(user, 'hasta 99', READ, READ, READ, READ);

    expect(status()).toHaveTextContent(
      'Página 1: sirven el 50 y el 60. Después de ésta no hay otra.',
    );
    expect(screen.getByText(/^Leíste 4 páginas\./)).toBeInTheDocument();
  });
});
