import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import OneOwner from './OneOwner';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');
const listed = () => screen.getAllByRole('listitem').map((item) => item.textContent);

const MOVE = 'let otra = lista;';
const LEND = 'let otra = &lista;';

describe('OneOwner', () => {
  it('has a single owner, before and after moving', async () => {
    const user = userEvent.setup();
    render(<OneOwner />);
    await user.click(press('Usar otra'));
    expect(status()).toHaveTextContent('otra todavía no existe.');
    await user.click(press(MOVE));
    expect(status()).toHaveTextContent(
      'La ficha pasó a otra. Los números siguen en el mismo lugar: no se copió ninguno.',
    );
    expect(listed()).toEqual(['lista: ya no es suya', 'otra: casa 100, 3 números']);

    await user.click(press('Usar lista'));
    expect(status()).toHaveTextContent('lista ya no tiene la ficha: Rust no te deja usarla.');
    await user.click(press('Usar otra'));
    expect(status()).toHaveTextContent('otra va a la casa 100, y encuentra 3, 8 y 5.');
  });

  it('can be used by both when it is lent', async () => {
    const user = userEvent.setup();
    render(<OneOwner />);
    await user.click(press(LEND));
    expect(status()).toHaveTextContent(
      'otra tiene la lista prestada. lista sigue siendo la dueña.',
    );
    await user.click(press('Usar lista'));
    expect(status()).toHaveTextContent('lista va a la casa 100, y encuentra 3, 8 y 5.');
    await user.click(press('Usar otra'));
    expect(status()).toHaveTextContent(
      'otra mira la lista que le prestaron, y encuentra 3, 8 y 5.',
    );

    expect(listed()).toEqual(['lista: casa 100, 3 números', 'otra: prestada, de lista']);
  });

  it('gives the card back to its owner when it starts over', async () => {
    const user = userEvent.setup();
    render(<OneOwner />);
    await user.click(press(MOVE));
    await user.click(press('Empezar de nuevo'));

    expect(listed()).toEqual(['lista: casa 100, 3 números', 'otra: todavía no existe']);
  });

  it('cannot give twice what it does not have', async () => {
    const user = userEvent.setup();
    render(<OneOwner />);
    await user.click(press(MOVE));
    await user.click(press(LEND));

    expect(status()).toHaveTextContent('lista ya no tiene la ficha: no puede darla ni prestarla.');
  });
});
