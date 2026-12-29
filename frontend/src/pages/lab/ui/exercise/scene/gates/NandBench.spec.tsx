import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import NandBench from './NandBench';
import { GO_GATE, RUST_GATE, type BenchWords } from './nand-bench';

const renderBench = (words: BenchWords) => render(<NandBench words={words} />);

describe('NandBench', () => {
  it('goes off only while both switches are on', async () => {
    const user = userEvent.setup();
    renderBench(RUST_GATE);
    const sign = screen.getByRole('status');
    expect(sign).toHaveTextContent('Mové una entrada, y mirá la lámpara.');

    await user.click(screen.getByRole('switch', { name: 'Entrada a' }));
    expect(screen.getByRole('switch', { name: 'Entrada a' })).toBeChecked();
    expect(sign).toHaveTextContent('nand(true, false) → true');

    await user.click(screen.getByRole('switch', { name: 'Entrada b' }));
    expect(sign).toHaveTextContent('nand(true, true) → false');

    await user.click(screen.getByRole('switch', { name: 'Entrada a' }));
    expect(sign).toHaveTextContent('nand(false, true) → true');
  });

  it('keeps the results in the notebook, and does not tell the ones that were not tried', async () => {
    const user = userEvent.setup();
    renderBench(RUST_GATE);
    const notes = () => screen.getAllByRole('listitem').map((note) => note.textContent);
    expect(notes()).toEqual([
      'false, false: ?',
      'false, true: ?',
      'true, false: ?',
      'true, true: ?',
    ]);
    expect(screen.getByText('Probaste 0 de 4.')).toBeInTheDocument();

    await user.click(screen.getByRole('switch', { name: 'Entrada b' }));
    expect(notes()[0]).toBe('false, false: ?');
    await user.click(screen.getByRole('switch', { name: 'Entrada b' }));

    expect(notes().slice(0, 2)).toEqual(['false, false: true', 'false, true: true']);
    expect(screen.getByText('Probaste 2 de 4.')).toBeInTheDocument();
  });

  it('asks what happened once the four pairs were tried', async () => {
    const user = userEvent.setup();
    renderBench(RUST_GATE);
    for (const name of ['Entrada a', 'Entrada b', 'Entrada a', 'Entrada b'])
      await user.click(screen.getByRole('switch', { name }));

    expect(screen.getByText('Ya probaste las cuatro. ¿En cuál se apaga?')).toBeInTheDocument();
  });

  it('writes ones and zeros in Go', async () => {
    const user = userEvent.setup();
    renderBench(GO_GATE);
    await user.click(screen.getByRole('switch', { name: 'Entrada a' }));

    expect(screen.getByRole('status')).toHaveTextContent('Nand(1, 0) → 1');
  });
});
