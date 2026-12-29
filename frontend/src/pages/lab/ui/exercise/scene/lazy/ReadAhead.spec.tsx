import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import ReadAhead from './ReadAhead';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');

const arrived = () =>
  screen
    .getAllByRole('listitem')
    .map((page) => page.textContent)
    .filter((page) => page?.endsWith('llegó'));

describe('ReadAhead', () => {
  it('brings the pages that follow, and does not go twice for the same one', async () => {
    const user = userEvent.setup();
    render(<ReadAhead />);
    await user.click(press('3'));
    expect(status()).toHaveTextContent(
      'La página 3 no estaba: un viaje al disco, y llegan la 3 y la 4.',
    );
    expect(arrived()).toEqual(['3: llegó', '4: llegó']);
    await user.click(press('4'));
    expect(status()).toHaveTextContent('La página 4 ya estaba: no hace falta ningún viaje.');
    expect(screen.getByText(/^Va 1 viaje\./)).toBeInTheDocument();
  });

  it('brings nothing after the last page, nor before the one that was asked for', async () => {
    const user = userEvent.setup();
    render(<ReadAhead />);
    await user.click(press('de a 5'));
    await user.click(press('7'));
    expect(status()).toHaveTextContent('llegan la 7, la 8 y la 9.');
    await user.click(press('6'));
    expect(status()).toHaveTextContent('La página 6 no estaba');
    expect(screen.getByText(/^Van 2 viajes\./)).toBeInTheDocument();
  });

  it('can bring them one by one', async () => {
    const user = userEvent.setup();
    render(<ReadAhead />);
    await user.click(press('de a 1'));
    await user.click(press('5'));

    expect(status()).toHaveTextContent('un viaje al disco, y llega la 5.');
  });

  it('starts over with everything in the disk', async () => {
    const user = userEvent.setup();
    render(<ReadAhead />);
    await user.click(press('3'));
    await user.click(press('Empezar de nuevo'));

    expect(arrived()).toEqual([]);
  });
});
