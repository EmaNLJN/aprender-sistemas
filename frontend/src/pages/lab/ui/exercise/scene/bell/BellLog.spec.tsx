import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import BellLog from './BellLog';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');
const log = () => screen.queryAllByRole('listitem').map((note) => note.textContent);

describe('BellLog', () => {
  it('finishes the order before it answers the bell', async () => {
    const user = userEvent.setup();
    render(<BellLog />);
    await user.click(press('Tocar el timbre'));
    expect(status()).toHaveTextContent('Sonó una vez mientras hacía «traer».');
    expect(log()).toEqual([]);

    await user.click(press('Seguir'));
    expect(status()).toHaveTextContent('Terminó «traer», atendió una vez, y ahora hace «sumar».');
    expect(log()).toEqual(['traer', 'atender']);
  });

  it('answers as many times as it rang', async () => {
    const user = userEvent.setup();
    render(<BellLog />);
    await user.click(press('Seguir'));
    await user.click(press('Tocar el timbre'));
    await user.click(press('Tocar el timbre'));
    expect(status()).toHaveTextContent('Sonó 2 veces mientras hacía «sumar».');
    await user.click(press('Seguir'));

    expect(status()).toHaveTextContent('Terminó «sumar», atendió 2 veces, y ahora hace «guardar».');
    expect(log()).toEqual(['traer', 'sumar', 'atender', 'atender']);
  });

  it('ends with the program, and starts over', async () => {
    const user = userEvent.setup();
    render(<BellLog />);
    for (let order = 0; order < 3; order += 1) await user.click(press('Seguir'));
    expect(status()).toHaveTextContent('Terminó «guardar», y no queda nada por hacer.');
    expect(log()).toEqual(['traer', 'sumar', 'guardar']);

    expect(press('Otra vez')).toHaveFocus();
    await user.click(press('Otra vez'));
    expect(log()).toEqual([]);
  });
});
