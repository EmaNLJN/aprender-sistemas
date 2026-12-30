import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { listed, status, tap } from '../playing';
import TwoBaskets from './TwoBaskets';

const ARRIVE = 'Llega ropa';
const WASH = 'Lavar';

describe('TwoBaskets', () => {
  it('washes first what arrived first', async () => {
    const user = userEvent.setup();
    render(<TwoBaskets />);
    await tap(user, ARRIVE, ARRIVE, ARRIVE);
    expect(status()).toHaveTextContent('Llegó falda: queda arriba de entrada.');
    await tap(user, WASH);

    expect(status()).toHaveTextContent(
      'salida estaba vacío: se mudaron 3 prendas, y se dieron vuelta. Se lavó campera.',
    );
    expect(listed()).toEqual(['entrada: vacío', 'salida: falda bufanda', 'lavadas: campera']);
    await tap(user, ARRIVE, WASH);
    expect(status()).toHaveTextContent('Se lavó bufanda, que estaba arriba de salida.');
    expect(listed()).toEqual(['entrada: chaleco', 'salida: falda', 'lavadas: campera bufanda']);
    expect(screen.getByText(/^Prendas mudadas: 3\./)).toBeInTheDocument();
  });

  it('has nothing to wash when both are empty', async () => {
    const user = userEvent.setup();
    render(<TwoBaskets />);
    await tap(user, WASH);
    expect(status()).toHaveTextContent('No hay ropa esperando.');
    await tap(user, ARRIVE, WASH);
    expect(status()).toHaveTextContent('se mudó 1 prenda. Se lavó campera.');
  });

  it('runs out of clothes, and starts over', async () => {
    const user = userEvent.setup();
    render(<TwoBaskets />);
    await tap(user, ARRIVE, ARRIVE, ARRIVE, ARRIVE, ARRIVE, ARRIVE);
    expect(status()).toHaveTextContent('Ya llegó toda la ropa.');
    await tap(user, 'Empezar de nuevo');

    expect(listed()).toEqual(['entrada: vacío', 'salida: vacío', 'lavadas: ninguna']);
  });
});
