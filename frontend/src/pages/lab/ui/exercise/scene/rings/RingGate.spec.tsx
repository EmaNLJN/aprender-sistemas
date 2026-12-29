import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import RingGate from './RingGate';
import { GO_GATE_WORDS, RUST_GATE_WORDS } from './ring-gate';

const press = (name: string) => screen.getByRole('button', { name });

describe('RingGate', () => {
  it('stops a program that gives a reserved order, and lets the kernel give it', async () => {
    const user = userEvent.setup();
    render(<RingGate words={RUST_GATE_WORDS} />);
    const status = screen.getByRole('status');

    await user.click(press('80'));
    expect(status).toHaveTextContent(
      'Un programa da la orden 80: el procesador no la hace, y le avisa al kernel.',
    );

    await user.click(press('El kernel · ring 0'));
    await user.click(press('80'));
    expect(status).toHaveTextContent('El kernel da la orden 80: el procesador la hace.');
  });

  it('stops the program itself in Go: it gives no more orders', async () => {
    const user = userEvent.setup();
    render(<RingGate words={GO_GATE_WORDS} />);
    const status = screen.getByRole('status');
    await user.click(press('parar'));
    expect(status).toHaveTextContent(
      'Un programa da la orden «parar»: el procesador lo frena ahí mismo, y le avisa al kernel.',
    );

    await user.click(press('sumar'));
    expect(status).toHaveTextContent('Ese programa ya está frenado: no da más órdenes.');
    expect(screen.getByText('Probaste 1 de 6.')).toBeInTheDocument();

    await user.click(press('Que pase otro programa'));
    await user.click(press('sumar'));
    expect(status).toHaveTextContent('Un programa da la orden «sumar»: el procesador la hace.');
  });

  it.each([
    ['80', 'no'],
    ['81', 'no'],
    ['35', 'sí'],
  ])('answers a program that gives the order %s with a «%s»', async (order, answer) => {
    const user = userEvent.setup();
    render(<RingGate words={RUST_GATE_WORDS} />);
    await user.click(press(order));

    expect(screen.getByText(`ring 3, ${order}`).closest('li')).toHaveTextContent(answer);
  });

  it('lets anybody give the orders that are not reserved', async () => {
    const user = userEvent.setup();
    render(<RingGate words={GO_GATE_WORDS} />);
    await user.click(press('sumar'));

    expect(screen.getByRole('status')).toHaveTextContent(
      'Un programa da la orden «sumar»: el procesador la hace.',
    );
  });

  it('keeps what was tried, and only that', async () => {
    const user = userEvent.setup();
    render(<RingGate words={RUST_GATE_WORDS} />);
    const notes = () => screen.getAllByRole('listitem').map((note) => note.textContent);
    expect(notes()).toHaveLength(6);
    expect(notes().every((note) => note?.endsWith('?'))).toBe(true);

    await user.click(press('80'));
    await user.click(press('35'));

    expect(notes()).toEqual([
      'ring 3, 80: no',
      'ring 0, 80: ?',
      'ring 3, 81: ?',
      'ring 0, 81: ?',
      'ring 3, 35: sí',
      'ring 0, 35: ?',
    ]);
    expect(screen.getByText('Probaste 2 de 6.')).toBeInTheDocument();
  });
});
