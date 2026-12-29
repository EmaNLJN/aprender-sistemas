import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import StepMachine from './StepMachine';
import { GO_MACHINE, RUST_MACHINE } from './step-machine';

const step = () => screen.getByRole('button', { name: 'Hacer la orden' });
const status = () => screen.getByRole('status');
const listed = (name: string) =>
  within(screen.getByRole('list', { name }))
    .getAllByRole('listitem')
    .map((item) => item.textContent);

describe('StepMachine', () => {
  it('obeys one order at a time, and says what changed', async () => {
    const user = userEvent.setup();
    render(<StepMachine machine={RUST_MACHINE} />);
    expect(screen.getByText('Sigue el lugar 0: un 18, «cargar 2».')).toBeInTheDocument();

    await user.click(step());
    expect(status()).toHaveTextContent('Hizo «cargar 2»: r1 vale 2.');

    await user.click(step());
    expect(status()).toHaveTextContent('Hizo «sumar 3»: r2 vale 3.');
    expect(listed('Registros')).toEqual(['r1: 2', 'r2: 3']);
  });

  it('goes back while r1 is not 0, and stops with what was added', async () => {
    const user = userEvent.setup();
    render(<StepMachine machine={RUST_MACHINE} />);
    for (let order = 0; order < 4; order += 1) await user.click(step());
    expect(status()).toHaveTextContent(
      'Hizo «saltar al 1»: r1 no es 0, así que sigue en el lugar 1.',
    );

    for (let order = 0; order < 3; order += 1) await user.click(step());
    expect(status()).toHaveTextContent('Hizo «saltar al 1»: r1 es 0, así que no salta.');

    await user.click(step());
    expect(status()).toHaveTextContent('Encontró un 0, y frenó. r2 vale 6.');
    await user.click(screen.getByRole('button', { name: 'Otra vez' }));
    expect(step()).toBeInTheDocument();
  });

  it('keeps the orders and their numbers in the same memory in Go', async () => {
    const user = userEvent.setup();
    render(<StepMachine machine={GO_MACHINE} />);
    expect(screen.getByText('Sigue el casillero 0: un 21, «traer 5».')).toBeInTheDocument();
    expect(listed('Memoria')[7]).toBe('7: 0');

    for (let order = 0; order < 3; order += 1) await user.click(step());

    expect(status()).toHaveTextContent('Hizo «guardar 7»: el casillero 7 vale 13.');
    expect(listed('Memoria')[7]).toBe('7: 13');
    expect(listed('Registros')).toEqual(['registro: 13']);
  });
});
