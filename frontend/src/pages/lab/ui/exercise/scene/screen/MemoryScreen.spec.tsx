import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import MemoryScreen from './MemoryScreen';
import { GO_SCREEN, RUST_SCREEN } from './memory-screen';

const press = (name: string) => screen.getByRole('button', { name });
const cells = () => screen.getAllByRole('listitem').map((cell) => cell.textContent);

describe('MemoryScreen', () => {
  it('writes the number of the letter and the one of its color', async () => {
    const user = userEvent.setup();
    render(<MemoryScreen words={RUST_SCREEN} />);
    await user.click(press('H'));

    expect(screen.getByRole('status')).toHaveTextContent(
      'En el lugar 0 quedó la H: es el 72, y el blanco, el 15. Sigue el lugar 1.',
    );
    expect(cells().slice(0, 4)).toEqual(['0: 72', '1: 15', '2: 0', '3: 0']);
  });

  it('writes in the chosen place, over what was there', async () => {
    const user = userEvent.setup();
    render(<MemoryScreen words={RUST_SCREEN} />);
    await user.click(press('2'));
    await user.click(press('rojo'));
    await user.click(press('A'));
    await user.click(press('2'));
    await user.click(press('verde'));
    await user.click(press('L'));

    expect(cells()).toEqual([
      '0: 0',
      '1: 0',
      '2: 0',
      '3: 0',
      '4: 76',
      '5: 2',
      '6: 0',
      '7: 0',
      '8: 0',
      '9: 0',
    ]);
  });

  it('moves to the next place after each letter, up to the last one', async () => {
    const user = userEvent.setup();
    render(<MemoryScreen words={RUST_SCREEN} />);
    await user.click(press('H'));
    expect(press('1')).toHaveAttribute('aria-pressed', 'true');
    for (let letter = 0; letter < 6; letter += 1) await user.click(press('O'));

    expect(press('4')).toHaveAttribute('aria-pressed', 'true');
    expect(cells()[8]).toBe('8: 79');
    expect(screen.getByRole('status')).toHaveTextContent(/^En el lugar 4 .* el 15\.$/);
  });

  it('keeps the letter and the background in a single number in Go', async () => {
    const user = userEvent.setup();
    render(<MemoryScreen words={GO_SCREEN} />);
    await user.click(press('A'));

    expect(screen.getByRole('status')).toHaveTextContent(
      'En el lugar 0 quedó la A: es el 65, y blanco sobre azul, el 31.',
    );
  });
});
