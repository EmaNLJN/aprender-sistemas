import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import NestedMaps from './NestedMaps';
import { GO_NESTED, RUST_NESTED } from './nested-maps';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');
const listed = () => screen.getAllByRole('listitem').map((item) => item.textContent);
const NEXT = 'Buscar en el mapa que sigue';

describe('NestedMaps', () => {
  it('goes through the map of the guest, and then through the one of the host', async () => {
    const user = userEvent.setup();
    render(<NestedMaps maps={RUST_NESTED} />);
    await user.click(press(NEXT));
    expect(status()).toHaveTextContent('El mapa de la invitada manda la página 0 a su marco 1.');
    expect(listed()[0]).toBe('página 0: ?');
    await user.click(press(NEXT));
    expect(status()).toHaveTextContent(
      'El de la anfitriona dice que ese marco 1 está, de verdad, en el 2.',
    );
    expect(listed()).toEqual(['página 0: marco 2', 'página 1: ?', 'página 2: ?']);

    await user.click(press(NEXT));
    expect(status()).toHaveTextContent('La página 0 ya pasó por los dos mapas.');
  });

  it('keeps what it found when it goes back to a page', async () => {
    const user = userEvent.setup();
    render(<NestedMaps maps={RUST_NESTED} />);
    await user.click(press(NEXT));
    await user.click(press(NEXT));
    await user.click(press('1'));
    await user.click(press('0'));

    expect(status()).toHaveTextContent('La página 0 va primero al mapa de la invitada.');
    expect(listed()[0]).toBe('página 0: marco 2');
  });

  it('does not look in the second map for what is missing in the first', async () => {
    const user = userEvent.setup();
    render(<NestedMaps maps={GO_NESTED} />);
    await user.click(press('2'));
    await user.click(press(NEXT));

    expect(status()).toHaveTextContent(
      'En el mapa de la invitada, la página 2 no está. Ya no hay qué buscar en el otro.',
    );
    expect(listed()[2]).toBe('página 2: falta');
  });

  it('may also be missing in the second one', async () => {
    const user = userEvent.setup();
    render(<NestedMaps maps={GO_NESTED} />);
    await user.click(press(NEXT));
    await user.click(press(NEXT));

    expect(status()).toHaveTextContent('En el de la anfitriona, ese marco 1 no está.');
    expect(listed()[0]).toBe('página 0: falta');
  });
});
