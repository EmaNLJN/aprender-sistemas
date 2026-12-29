import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import WhoLeaves from './WhoLeaves';
import { GO_LEAVING, RUST_LEAVING, tripsOf } from './who-leaves';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');
const NEXT = 'Usar la que sigue';

describe('WhoLeaves', () => {
  it('brings what is missing while there is room, and nothing when it is there', async () => {
    const user = userEvent.setup();
    render(<WhoLeaves rule={RUST_LEAVING} />);
    await user.click(press(NEXT));
    expect(status()).toHaveTextContent('Usó la 1. No estaba: un viaje al disco.');
    await user.click(press(NEXT));
    await user.click(press(NEXT));
    await user.click(press(NEXT));
    expect(status()).toHaveTextContent('Usó la 1, que ya estaba.');
    expect(screen.getAllByRole('listitem')[0]).toHaveTextContent('marco 0: la 1, hora 4');
  });

  it('asks whom to take out when there is no room', async () => {
    const user = userEvent.setup();
    render(<WhoLeaves rule={RUST_LEAVING} />);
    await user.click(press('Sacar del marco 1'));
    expect(status()).toHaveTextContent('Todavía no hace falta sacar a nadie.');
    for (let use = 0; use < 5; use += 1) await user.click(press(NEXT));
    expect(status()).toHaveTextContent('Hace falta la 4, y no hay lugar. ¿A quién sacás?');
    await user.click(press(NEXT));
    expect(status()).toHaveTextContent('Primero hay que hacerle lugar a la 4.');

    await user.click(press('Sacar del marco 1'));
    expect(status()).toHaveTextContent('Salió la 2, y entró la 4: un viaje al disco.');
    expect(screen.getByText(/^Usó 5 de 11\. Van 4 viajes al disco\./)).toBeInTheDocument();
  });

  it('shows in Go what comes next, without what was already used', async () => {
    const user = userEvent.setup();
    render(<WhoLeaves rule={GO_LEAVING} />);
    expect(screen.getByText('Lo que viene: 1, 2, 3, 1, 4, 1, 2, 5, 1, 2, 4.')).toBeInTheDocument();
    await user.click(press(NEXT));
    await user.click(press(NEXT));

    expect(screen.getByText('Lo que viene: 3, 1, 4, 1, 2, 5, 1, 2, 4.')).toBeInTheDocument();
  });

  it.each([
    [RUST_LEAVING, 'Sacando siempre a la que hace más que no se usa, son 7.'],
    [GO_LEAVING, 'La manera perfecta hace 6.'],
  ])('compares the trips at the end', async (rule, comparison) => {
    const user = userEvent.setup();
    render(<WhoLeaves rule={rule} />);
    for (
      let turn = 0;
      turn < 40 && !screen.queryByRole('button', { name: 'Otra vez' });
      turn += 1
    ) {
      await user.click(press(NEXT));
      if (status().textContent?.includes('¿A quién sacás?'))
        await user.click(press('Sacar del marco 0'));
    }

    expect(status()).toHaveTextContent(/Fueron \d+ viajes al disco\./);
    expect(status()).toHaveTextContent(comparison);
  });

  it('counts the trips of each rule', () => {
    expect(tripsOf([1, 2, 3, 4, 1], RUST_LEAVING.choose)).toBe(5);
    expect(tripsOf([1, 2, 3, 4, 1], GO_LEAVING.choose)).toBe(4);
    expect(tripsOf([1, 1, 2, 1], GO_LEAVING.choose)).toBe(2);
  });
});
