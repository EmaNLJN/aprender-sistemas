import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import KernelCounter from './KernelCounter';
import { GO_MENU, RUST_MENU } from './kernel-counter';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');

describe('KernelCounter', () => {
  it('answers each request of the menu in Rust', async () => {
    const user = userEvent.setup();
    render(<KernelCounter menu={RUST_MENU} />);
    await user.click(press('1 · mostrar letras'));
    expect(status()).toHaveTextContent(
      'Pedido 1 con el dato 24: Some(24). Se mostraron 24 letras.',
    );

    await user.click(press('2 · ¿cuántos tics?'));
    expect(status()).toHaveTextContent('Some(500). Pasaron 500 tics.');

    await user.click(press('3 · dormir'));
    expect(status()).toHaveTextContent('Some(524). Se despierta en el tic 524.');
  });

  it('says no to a request that does not exist, and goes on', async () => {
    const user = userEvent.setup();
    render(<KernelCounter menu={RUST_MENU} />);
    await user.click(press('9 · ¿?'));
    expect(status()).toHaveTextContent('Pedido 9 con el dato 24: None. Ese pedido no existe.');

    await user.click(press('1 · mostrar letras'));
    expect(status()).toHaveTextContent('Some(24)');
  });

  it('gives memory in whole pages, and says no with a negative number, in Go', async () => {
    const user = userEvent.setup();
    render(<KernelCounter menu={GO_MENU} />);
    await user.click(press('5000'));
    await user.click(press('3 · pedir memoria'));
    expect(status()).toHaveTextContent('Pedido 3 con el dato 5000: 2. Hacen falta 2 páginas.');

    await user.click(press('9 · ¿?'));
    expect(status()).toHaveTextContent('Pedido 9 con el dato 5000: -38. Eso no está en el menú.');
  });

  it.each([
    ['24', '1. Hace falta 1 página.'],
    ['4096', '1. Hace falta 1 página.'],
    ['5000', '2. Hacen falta 2 páginas.'],
  ])('gives the pages that fit %s cells', async (datum, answer) => {
    const user = userEvent.setup();
    render(<KernelCounter menu={GO_MENU} />);
    await user.click(press('3 · pedir memoria'));
    await user.click(press(datum));

    expect(status()).toHaveTextContent(answer);
  });
});
