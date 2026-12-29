import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import BookedSeats from './BookedSeats';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');
const listed = () => screen.getAllByRole('listitem').map((item) => item.textContent);

describe('BookedSeats', () => {
  it('spends a page only when something is written in it for the first time', async () => {
    const user = userEvent.setup();
    render(<BookedSeats />);
    expect(screen.getByText('Pidió 6 páginas, y no gasta ninguna.')).toBeInTheDocument();
    await user.click(press('4096'));
    expect(status()).toHaveTextContent(
      'La casa 4096 es de la página 1, que no tenía marco: el kernel le consigue uno.',
    );
    await user.click(press('4096'));
    expect(status()).toHaveTextContent('La casa 4096 es de la página 1, que ya tenía marco.');
    expect(screen.getByText('Pidió 6 páginas, y gasta 1.')).toBeInTheDocument();
  });

  it('knows that the last cell of a page is still of that page', async () => {
    const user = userEvent.setup();
    render(<BookedSeats />);
    for (const cell of ['10', '4095', '4096', '20000']) await user.click(press(cell));

    expect(listed()).toEqual([
      'página 0: con marco',
      'página 1: con marco',
      'página 2: anotada',
      'página 3: anotada',
      'página 4: con marco',
      'página 5: anotada',
    ]);
  });
});
