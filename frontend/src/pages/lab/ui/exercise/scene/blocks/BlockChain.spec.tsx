import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import BlockChain from './BlockChain';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');
const listed = () => screen.getAllByRole('listitem').map((item) => item.textContent);

async function tap(user: ReturnType<typeof userEvent.setup>, ...names: string[]) {
  for (const name of names) await user.click(press(name));
}

const FIX = 'Arreglar el que no coincide';

describe('BlockChain', () => {
  it('is noticed by the block that comes after', async () => {
    const user = userEvent.setup();
    render(<BlockChain />);
    expect(screen.getByText(/^Hay 4 bloques buenos seguidos\./)).toBeInTheDocument();
    await tap(user, 'Cambiar el bloque 1');

    expect(status()).toHaveTextContent(
      'El dato del bloque 1 pasó de 3 a 4. Su huella ahora es 190, y el bloque 2 guarda 189.',
    );
    expect(screen.getByText(/^Hay 2 bloques buenos seguidos\./)).toBeInTheDocument();
    expect(listed()[2]).toBe('bloque 2: guarda 189, dato 9');
  });

  it('has to repair all the ones that follow', async () => {
    const user = userEvent.setup();
    render(<BlockChain />);
    await tap(user, 'Cambiar el bloque 1', FIX);
    expect(status()).toHaveTextContent(
      'El bloque 2 ahora guarda 190, y por eso su huella pasó a ser 854. El bloque 3 guarda 823.',
    );
    await tap(user, FIX);
    expect(status()).toHaveTextContent('El bloque 3 ahora guarda 854. Están los cuatro bien.');
    await tap(user, FIX);

    expect(status()).toHaveTextContent('Están los cuatro bien: no hay nada que arreglar.');
  });

  it('is not noticed in the last one', async () => {
    const user = userEvent.setup();
    render(<BlockChain />);
    await tap(user, 'Cambiar el bloque 3');

    expect(status()).toHaveTextContent(
      'El dato del bloque 3 pasó de 4 a 5. Después no viene ninguno que haya guardado su huella.',
    );
    expect(screen.getByText(/^Hay 4 bloques buenos seguidos\./)).toBeInTheDocument();
  });
});
