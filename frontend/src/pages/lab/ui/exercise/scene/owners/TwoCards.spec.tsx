import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import TwoCards from './TwoCards';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');
const listed = () => screen.getAllByRole('listitem').map((item) => item.textContent);

const COPY_CARD = 'nueva := receta';
const NEW_PLACES = 'Pedir lugares nuevos';
const CHANGE = 'Tachar en nueva';

describe('TwoCards', () => {
  it('changes the recipe too when both cards go to the same place', async () => {
    const user = userEvent.setup();
    render(<TwoCards />);
    await user.click(press(COPY_CARD));
    expect(status()).toHaveTextContent(
      'Se copió la ficha, y no los números: las dos llevan al casillero 100.',
    );
    await user.click(press(CHANGE));

    expect(status()).toHaveTextContent(
      'En el casillero 100 había un 2, y ahora hay un 4. receta también lo ve.',
    );
    expect(listed()).toEqual(['receta: 4 3 5', 'nueva: 4 3 5']);
  });

  it('leaves the recipe alone when the new one has its own places', async () => {
    const user = userEvent.setup();
    render(<TwoCards />);
    await user.click(press(NEW_PLACES));
    expect(status()).toHaveTextContent(
      'nueva tiene tres lugares propios, desde el casillero 200, y en todos hay un 0.',
    );
    await user.click(press(CHANGE));
    await user.click(press(CHANGE));

    expect(status()).toHaveTextContent(
      'En el casillero 201 había un 0, y ahora hay un 6. receta no cambió.',
    );
    expect(listed()).toEqual(['receta: 2 3 5', 'nueva: 4 6 0']);
  });

  it('says why nothing can be changed yet, and when everything already was', async () => {
    const user = userEvent.setup();
    render(<TwoCards />);
    await user.click(press(CHANGE));
    expect(status()).toHaveTextContent('nueva todavía no existe.');
    await user.click(press(NEW_PLACES));
    for (let place = 0; place < 4; place += 1) await user.click(press(CHANGE));

    expect(status()).toHaveTextContent('Ya tachaste los tres.');
    expect(listed()[1]).toBe('nueva: 4 6 10');
  });

  it('does not repair the recipe by asking for new places later', async () => {
    const user = userEvent.setup();
    render(<TwoCards />);
    await user.click(press(COPY_CARD));
    await user.click(press(CHANGE));
    await user.click(press(NEW_PLACES));
    expect(listed()).toEqual(['receta: 4 3 5', 'nueva: 0 0 0']);
    await user.click(press(CHANGE));
    expect(listed()).toEqual(['receta: 4 3 5', 'nueva: 8 0 0']);

    await user.click(press('Empezar de nuevo'));
    expect(listed()).toEqual(['receta: 2 3 5', 'nueva: todavía no existe']);
  });
});
