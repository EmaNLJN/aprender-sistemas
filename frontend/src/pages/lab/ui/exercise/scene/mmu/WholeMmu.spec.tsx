import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import WholeMmu from './WholeMmu';
import { GO_COMPUTER, RUST_COMPUTER } from './whole-mmu';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');
const listed = () => screen.getAllByRole('listitem').map((item) => item.textContent);
const ask = async (user: ReturnType<typeof userEvent.setup>, ...names: string[]) => {
  for (const name of [...names, 'Pedir']) await user.click(press(name));
};

const NOWHERE = ['recuerdos: –', 'mapa: –', 'kernel: –', 'permisos: –'];

describe('WholeMmu', () => {
  it('goes through every piece the first time, and remembers the second', async () => {
    const user = userEvent.setup();
    render(<WholeMmu computer={RUST_COMPUTER} />);
    await ask(user);
    expect(status()).toHaveTextContent(
      'Página 0, leer: la MMU no se acordaba, y caminó el mapa. La página no estaba, y el kernel le consiguió el marco 6. Los permisos alcanzan: pasa.',
    );
    expect(listed()).toEqual([
      'recuerdos: no estaba',
      'mapa: no estaba',
      'kernel: marco 6',
      'permisos: pasa',
    ]);

    await ask(user);
    expect(status()).toHaveTextContent(
      'Página 0, leer: la MMU se acordaba del marco 6. Los permisos alcanzan: pasa.',
    );
    expect(listed()).toEqual(['recuerdos: marco 6', 'mapa: –', 'kernel: –', 'permisos: pasa']);
    expect(screen.getByText(/^Caminó el mapa 1 vez\./)).toBeInTheDocument();
  });

  it('does not leave the old answer under another choice', async () => {
    const user = userEvent.setup();
    render(<WholeMmu computer={RUST_COMPUTER} />);
    await ask(user);
    await user.click(press('3'));
    expect(status()).toHaveTextContent('Página 3, leer: falta pedirla.');
    expect(listed()).toEqual(NOWHERE);

    await user.click(press('escribir'));
    expect(status()).toHaveTextContent('Página 3, escribir: falta pedirla.');
  });

  it('checks the permissions even when it remembers', async () => {
    const user = userEvent.setup();
    render(<WholeMmu computer={RUST_COMPUTER} />);
    await ask(user, '1', 'escribir');
    expect(status()).toHaveTextContent('Es sólo para leer: habría que cerrar el programa.');
    await ask(user);

    expect(status()).toHaveTextContent(
      'Página 1, escribir: la MMU se acordaba del marco 6. Es sólo para leer: habría que cerrar el programa.',
    );
  });

  it('does not give a page that nobody promised, and walks the map each time', async () => {
    const user = userEvent.setup();
    render(<WholeMmu computer={RUST_COMPUTER} />);
    await ask(user, '3');
    await ask(user);

    expect(status()).toHaveTextContent(
      'La página no estaba, y nadie se la había prometido: habría que cerrar el programa.',
    );
    expect(listed()[3]).toBe('permisos: –');
    expect(screen.getByText(/^Caminó el mapa 2 veces\./)).toBeInTheDocument();
  });

  it('does not let a program read a page of the kernel', async () => {
    const user = userEvent.setup();
    render(<WholeMmu computer={RUST_COMPUTER} />);
    await ask(user, '4');

    expect(status()).toHaveTextContent(
      'La página estaba, en el marco 0. Es del kernel: habría que cerrar el programa.',
    );
  });

  it('remembers two pages, and forgets by turns', async () => {
    const user = userEvent.setup();
    render(<WholeMmu computer={RUST_COMPUTER} />);
    for (const page of ['0', '1', '2']) await ask(user, page);
    await ask(user, '0');

    expect(status()).toHaveTextContent(
      'Página 0, leer: la MMU no se acordaba, y caminó el mapa. La página estaba, en el marco 6. Los permisos alcanzan: pasa.',
    );
  });

  it('forgets when another program enters, and each one has its own frames', async () => {
    const user = userEvent.setup();
    render(<WholeMmu computer={GO_COMPUTER} />);
    await ask(user);
    expect(status()).toHaveTextContent('le consiguió el marco 4');
    await user.click(press('Programa 1'));
    expect(status()).toHaveTextContent(
      'Pasó al programa 1: cambia el mapa, y los recuerdos empiezan de cero.',
    );
    expect(listed()).toEqual(NOWHERE);
    await ask(user);
    expect(status()).toHaveTextContent('le consiguió el marco 2');

    await user.click(press('Programa 1'));
    expect(status()).toHaveTextContent('El programa 1 ya estaba: no hace falta olvidar nada.');
    await ask(user);
    expect(status()).toHaveTextContent('la MMU se acordaba del marco 2.');
  });

  it('shares a page that only one of them can write', async () => {
    const user = userEvent.setup();
    render(<WholeMmu computer={GO_COMPUTER} />);
    await ask(user, '2', 'escribir');
    expect(status()).toHaveTextContent(
      'La página estaba, en el marco 1. Los permisos alcanzan: pasa.',
    );
    await user.click(press('Programa 1'));
    await ask(user);
    expect(status()).toHaveTextContent('La página estaba, en el marco 1. Es sólo para leer');
  });

  it('starts over with nothing remembered', async () => {
    const user = userEvent.setup();
    render(<WholeMmu computer={RUST_COMPUTER} />);
    await ask(user);
    await user.click(press('Empezar de nuevo'));
    await ask(user);

    expect(status()).toHaveTextContent('la MMU no se acordaba');
  });
});
