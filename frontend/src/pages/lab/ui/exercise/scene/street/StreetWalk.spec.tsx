import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import StreetWalk from './StreetWalk';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');

describe('StreetWalk', () => {
  it('changes page when a page is over', async () => {
    const user = userEvent.setup();
    render(<StreetWalk cell="casa" />);
    expect(status()).toHaveTextContent('La casa 4090: página 0, lugar 4090.');

    await user.click(press('Avanzar 10'));
    expect(status()).toHaveTextContent('La casa 4100: página 1, lugar 4.');
  });

  it('cuts the same address in another place when the pages are smaller', async () => {
    const user = userEvent.setup();
    render(<StreetWalk cell="casillero" />);
    await user.click(press('16'));
    expect(status()).toHaveTextContent('El casillero 4090: página 255, lugar 10.');
    for (let step = 0; step < 6; step += 1) await user.click(press('Avanzar 1'));

    expect(status()).toHaveTextContent('El casillero 4096: página 256, lugar 0.');
  });

  it('stops at the end of the street, and can go back to its beginning', async () => {
    const user = userEvent.setup();
    render(<StreetWalk cell="casa" />);
    for (let step = 0; step < 13; step += 1) await user.click(press('Avanzar 1000'));
    expect(status()).toHaveTextContent(
      'La memoria termina acá. La casa 16383: página 3, lugar 4095.',
    );

    await user.click(press('Volver al 0'));
    expect(status()).toHaveTextContent('La casa 0: página 0, lugar 0.');
  });
});
