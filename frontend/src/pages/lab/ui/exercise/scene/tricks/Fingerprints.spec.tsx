import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import Fingerprints from './Fingerprints';

const cable = (value: number) => screen.getByRole('switch', { name: `Cable de ${value}` });
const status = () => screen.getByRole('status');

describe('Fingerprints', () => {
  it('counts the wires that are different', async () => {
    const user = userEvent.setup();
    render(<Fingerprints />);
    expect(status()).toHaveTextContent('Las dos huellas son iguales: ningún cable distinto.');

    await user.click(cable(128));
    expect(status()).toHaveTextContent('Hay 1 cable distinto entre las dos huellas.');
    await user.click(cable(1));
    await user.click(cable(8));
    expect(status()).toHaveTextContent('Hay 3 cables distintos entre las dos huellas.');

    await user.click(cable(8));
    expect(status()).toHaveTextContent('Hay 2 cables distintos entre las dos huellas.');
  });

  it('marks which ones they are', async () => {
    const user = userEvent.setup();
    render(<Fingerprints />);
    await user.click(cable(64));

    const marks = screen.getAllByRole('listitem').map((mark) => mark.textContent);
    expect(marks).toEqual([
      '128: no',
      '64: sí',
      '32: no',
      '16: no',
      '8: no',
      '4: no',
      '2: no',
      '1: no',
    ]);
  });
});
