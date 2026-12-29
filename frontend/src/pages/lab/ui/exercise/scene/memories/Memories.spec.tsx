import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import Memories from './Memories';
import { GO_ROW, RUST_HOOKS } from './memories';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');
const listed = () => screen.getAllByRole('listitem').map((item) => item.textContent);

describe('Memories', () => {
  it('gives each page a single hook, and erases whoever was there', async () => {
    const user = userEvent.setup();
    render(<Memories rule={RUST_HOOKS} />);
    await user.click(press('1'));
    expect(status()).toHaveTextContent(
      'La página 1 va en el gancho 1, que estaba vacío: es un fallo.',
    );
    await user.click(press('5'));
    expect(status()).toHaveTextContent(
      'La página 5 va en el gancho 1, y ahí estaba la 1: es un fallo, y la borra.',
    );
    await user.click(press('5'));
    expect(status()).toHaveTextContent('La página 5 está en el gancho 1: es un acierto.');

    expect(listed()).toEqual([
      'gancho 0: vacío',
      'gancho 1: 5',
      'gancho 2: vacío',
      'gancho 3: vacío',
    ]);
    expect(screen.getByText(/^Van 2 fallos en 3 pedidos\./)).toBeInTheDocument();
  });

  it('takes out the oldest one in Go, even if it was just used', async () => {
    const user = userEvent.setup();
    render(<Memories rule={GO_ROW} />);
    for (const page of ['5', '6', '7']) await user.click(press(page));
    await user.click(press('5'));
    expect(status()).toHaveTextContent(
      'La página 5 estaba anotada: es un acierto, y la fila no cambia.',
    );
    await user.click(press('2'));

    expect(status()).toHaveTextContent(
      'La página 2 no estaba: es un fallo. Se anota al final, y se va la 5.',
    );
    expect(listed()).toEqual(['primera: 6', 'segunda: 7', 'tercera: 2']);
  });

  it('does not take an empty hook for the page 0', async () => {
    const user = userEvent.setup();
    render(<Memories rule={RUST_HOOKS} />);
    await user.click(press('0'));

    expect(status()).toHaveTextContent(
      'La página 0 va en el gancho 0, que estaba vacío: es un fallo.',
    );
    expect(screen.getByText(/^Va 1 fallo en 1 pedido\./)).toBeInTheDocument();
  });

  it('forgets everything when it starts over', async () => {
    const user = userEvent.setup();
    render(<Memories rule={RUST_HOOKS} />);
    await user.click(press('3'));
    await user.click(press('Empezar de nuevo'));

    expect(listed().every((hook) => hook?.endsWith('vacío'))).toBe(true);
  });
});
