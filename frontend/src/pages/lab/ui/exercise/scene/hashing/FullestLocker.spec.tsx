import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import FullestLocker from './FullestLocker';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');
const listed = () => screen.getAllByRole('listitem').map((item) => item.textContent);

async function tap(user: ReturnType<typeof userEvent.setup>, ...names: string[]) {
  for (const name of names) await user.click(press(name));
}

describe('FullestLocker', () => {
  it.each([
    ['6', 'Con 6 casilleros, al más lleno le tocan 6 socios.', '0: 12 24 36 48 60 72'],
    ['8', 'Con 8 casilleros, al más lleno le tocan 3 socios.', '0: 24 48 72'],
    ['9', 'Con 9 casilleros, al más lleno le tocan 2 socios.', '0: 36 72'],
    ['7', 'Con 7 casilleros, al más lleno le toca 1 socio.', '0: vacío'],
  ])('spreads the same members over %s lockers', async (lockers, story, first) => {
    const user = userEvent.setup();
    render(<FullestLocker />);
    await tap(user, lockers);

    expect(status()).toHaveTextContent(story);
    expect(listed()).toHaveLength(Number(lockers));
    expect(listed()[0]).toBe(first);
  });

  it('spreads nobody until the lockers are chosen', () => {
    render(<FullestLocker />);

    expect(status()).toHaveTextContent(
      'Seis socios esperan su casillero: 12, 24, 36, 48, 60 y 72.',
    );
    expect(screen.queryAllByRole('listitem')).toEqual([]);
  });
});
