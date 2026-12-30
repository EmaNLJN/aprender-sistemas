import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import SplitDrawer from './SplitDrawer';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');
const listed = () => screen.getAllByRole('listitem').map((item) => item.textContent);

async function tap(user: ReturnType<typeof userEvent.setup>, ...names: string[]) {
  for (const name of names) await user.click(press(name));
}

describe('SplitDrawer', () => {
  it('splits the drawer only when there is no room', async () => {
    const user = userEvent.setup();
    render(<SplitDrawer />);
    await tap(user, 'Llega la 30');
    expect(status()).toHaveTextContent('La 30 entró en el cajón 0.');
    expect(listed()).toEqual(['cajón 0: 20 30 50 70']);
    await tap(user, 'Llega la 40');

    expect(status()).toHaveTextContent(
      'Con la 40, en el cajón 0 habría 5 fichas, y entran 4: se partió en dos.',
    );
    expect(listed()).toEqual(['cajón 0: 20 30', 'cajón 1: 40 50 70']);
  });

  it('puts each card in the drawer where it goes, in order', async () => {
    const user = userEvent.setup();
    render(<SplitDrawer />);
    await tap(user, 'Llega la 30', 'Llega la 40', 'Llega la 10', 'Llega la 60', 'Llega la 90');
    expect(status()).toHaveTextContent(
      'Con la 90, en el cajón 1 habría 5 fichas, y entran 4: se partió en dos.',
    );

    expect(listed()).toEqual(['cajón 0: 10 20 30', 'cajón 1: 40 50', 'cajón 2: 60 70 90']);
  });

  it('does not keep the same card twice, and can start over', async () => {
    const user = userEvent.setup();
    render(<SplitDrawer />);
    await tap(user, 'Llega la 30', 'Llega la 30');
    expect(status()).toHaveTextContent('La 30 ya está guardada, en el cajón 0.');
    await tap(user, 'Empezar de nuevo');

    expect(listed()).toEqual(['cajón 0: 20 50 70']);
  });
});
