import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import PlacesLine from './PlacesLine';
import { GO_LINE, RUST_LINE } from './places-line';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');
const listed = () => screen.getAllByRole('listitem').map((item) => item.textContent);

describe('PlacesLine', () => {
  it('has room, and yet nothing long fits', async () => {
    const user = userEvent.setup();
    render(<PlacesLine line={RUST_LINE} />);
    await user.click(press('3 seguidos'));

    expect(status()).toHaveTextContent('No entra: hay 5 libres, y el hueco más largo es de 2.');
  });

  it('uses the first gap where it fits', async () => {
    const user = userEvent.setup();
    render(<PlacesLine line={RUST_LINE} />);
    await user.click(press('2 seguidos'));
    expect(status()).toHaveTextContent('Entra, desde el broche 4.');
    expect(listed().join(' ')).toBe(
      '0: A 1: A 2: libre 3: B 4: E 5: E 6: C 7: C 8: C 9: libre 10: D 11: libre',
    );
    await user.click(press('1 seguido'));
    expect(status()).toHaveTextContent('Entra, desde el broche 2.');
  });

  it('joins the gaps when something leaves', async () => {
    const user = userEvent.setup();
    render(<PlacesLine line={RUST_LINE} />);
    await user.click(press('Sacar B'));
    expect(status()).toHaveTextContent('Salió B. Ahora hay 6 libres.');
    await user.click(press('4 seguidos'));

    expect(status()).toHaveTextContent('Entra, desde el broche 2.');
  });

  it('counts a single free place as one', async () => {
    const user = userEvent.setup();
    render(<PlacesLine line={RUST_LINE} />);
    for (const length of ['2 seguidos', '1 seguido', '1 seguido', '1 seguido'])
      await user.click(press(length));
    await user.click(press('1 seguido'));
    expect(status()).toHaveTextContent('No entra: no hay ninguno libre.');
    await user.click(press('Sacar B'));

    expect(status()).toHaveTextContent('Salió B. Ahora hay 1 libre.');
  });

  it('says why it does not fit in Go', async () => {
    const user = userEvent.setup();
    render(<PlacesLine line={GO_LINE} />);
    await user.click(press('4 seguidos'));
    expect(status()).toHaveTextContent(
      'Está repartido: hay 5 libres, y el hueco más grande es de 2.',
    );
    await user.click(press('1 seguido'));
    await user.click(press('4 seguidos'));
    expect(status()).toHaveTextContent(
      'Está repartido: hay 4 libres, y el hueco más grande es de 2.',
    );
    await user.click(press('2 seguidos'));
    await user.click(press('4 seguidos'));

    expect(status()).toHaveTextContent('No hay: quedan 2 libres.');
  });
});
