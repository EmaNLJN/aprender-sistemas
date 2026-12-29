import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import TwoMaps from './TwoMaps';
import { GO_MAPS, RUST_MAPS } from './two-maps';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');

describe('TwoMaps', () => {
  it('takes the same address to a different frame in each program', async () => {
    const user = userEvent.setup();
    render(<TwoMaps maps={RUST_MAPS} />);
    await user.click(press('5000'));
    expect(status()).toHaveTextContent(
      'Para el programa A, la casa 5000 está en su página 1, y sobran 904. Su mapa la manda al marco 2.',
    );

    await user.click(press('Programa B'));
    expect(status()).toHaveTextContent(
      'Para el programa B, la casa 5000 está en su página 1, y sobran 904. Su mapa la manda al marco 5.',
    );
  });

  it('changes page exactly at 4096', async () => {
    const user = userEvent.setup();
    render(<TwoMaps maps={RUST_MAPS} />);
    await user.click(press('4095'));
    expect(status()).toHaveTextContent('está en su página 0, y sobran 4095');

    await user.click(press('4096'));
    expect(status()).toHaveTextContent('está en su página 1, y sobran 0');
  });

  it('has a page that both programs share in Go', async () => {
    const user = userEvent.setup();
    render(<TwoMaps maps={GO_MAPS} />);
    await user.click(press('100'));
    expect(status()).toHaveTextContent('la dirección 100 está en su página 0');
    expect(status()).toHaveTextContent('marco 3');

    await user.click(press('Programa B'));
    expect(status()).toHaveTextContent('marco 3');
  });
});
