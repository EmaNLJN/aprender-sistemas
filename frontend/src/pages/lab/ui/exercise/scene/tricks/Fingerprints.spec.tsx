import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import Fingerprints from './Fingerprints';

const cable = (value: number) => screen.getByRole('switch', { name: `Cable de ${value}` });
const status = () => screen.getByRole('status');

describe('Fingerprints', () => {
  it('says how many wires are different, and which ones', async () => {
    const user = userEvent.setup();
    render(<Fingerprints />);
    expect(status()).toHaveTextContent('Las dos huellas son iguales: ningún cable distinto.');

    await user.click(cable(128));
    expect(status()).toHaveTextContent('Hay 1 cable distinto: el de 128.');
    await user.click(cable(1));
    await user.click(cable(8));
    expect(status()).toHaveTextContent('Hay 3 cables distintos: los de 128, 8 y 1.');

    await user.click(cable(8));
    expect(status()).toHaveTextContent('Hay 2 cables distintos: los de 128 y 1.');
  });

  it('shows the wires of the one that is wanted, to compare them', () => {
    render(<Fingerprints />);

    const wanted = screen.getAllByRole('listitem').map((wire) => wire.textContent);
    expect(wanted).toEqual(['128: 1', '64: 0', '32: 1', '16: 1', '8: 0', '4: 0', '2: 1', '1: 0']);
  });
});
