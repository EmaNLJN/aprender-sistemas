import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import WhoRises from './WhoRises';
import { bothSides, riseTo } from './who-rises';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');
const listed = () => screen.getAllByRole('listitem').map((item) => item.textContent);

describe('WhoRises', () => {
  it.each(['25', '55'])('keeps the order with the %s on top', async (score) => {
    const user = userEvent.setup();
    render(<WhoRises />);
    await user.click(press(score));

    expect(status()).toHaveTextContent(`Con el ${score} arriba, el orden se mantiene.`);
  });

  it.each([
    ['70', 'el 55 y el 60 quedan en Mas, y son menores'],
    ['5', 'el 15 y el 25 quedan en Menos, y son mayores'],
    ['60', 'el 55 queda en Mas, y es menor'],
  ])('breaks the order with the %s on top', async (score, reason) => {
    const user = userEvent.setup();
    render(<WhoRises />);
    await user.click(press(score));

    expect(status()).toHaveTextContent(`Con el ${score} arriba, ${reason}. Se rompe el orden.`);
  });

  it('says where each one ended up', async () => {
    const user = userEvent.setup();
    render(<WhoRises />);
    expect(listed()).toEqual(['Menos: 5 15 25', 'arriba: –', 'Mas: 55 60 70 85']);
    await user.click(press('55'));

    expect(listed()).toEqual(['Menos: 5 15 25', 'arriba: 55', 'Mas: 60 70 85']);
  });

  it('only accepts the two that are next to the one that left', () => {
    const { less, more } = bothSides(null);

    expect([...less, ...more].filter((score) => riseTo(score).keepsOrder)).toEqual([25, 55]);
  });
});
