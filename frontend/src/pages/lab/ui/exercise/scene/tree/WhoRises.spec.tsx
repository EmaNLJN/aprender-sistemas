import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import WhoRises from './WhoRises';
import { inOrder } from './rotation';
import { SCORES, bothSides, riseTo } from './who-rises';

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

  it('says who hangs from whom, before and after', async () => {
    const user = userEvent.setup();
    render(<WhoRises />);
    expect(status()).toHaveTextContent(
      'Sacaron al 40, que estaba arriba y tenía a alguien de cada lado.',
    );
    expect(screen.getByRole('img')).toHaveAccessibleName(/con el lugar de arriba vacío/);
    expect(listed()).toEqual(['Menos: 15(5,25)', 'arriba: –', 'Mas: 70(55(-,60),85)']);
    await user.click(press('55'));

    expect(screen.getByRole('img')).toHaveAccessibleName(/con el 55 arriba/);
    expect(listed()).toEqual(['Menos: 15(5,25)', 'arriba: 55', 'Mas: 70(60,85)']);
  });

  it('leaves both sides in order without the one that went up, whoever it is', () => {
    for (const score of SCORES) {
      const { less, more } = bothSides(score);
      const rest = SCORES.filter((other) => other !== score);

      expect([...inOrder(less), ...inOrder(more)]).toEqual(rest);
    }
  });

  it('only accepts the two that are next to the one that left', () => {
    expect(SCORES.filter((score) => riseTo(score).keepsOrder)).toEqual([25, 55]);
  });
});
