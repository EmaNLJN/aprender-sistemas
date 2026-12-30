import { render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Exercise, LabResultV1 } from '../../../../entities/exercise';
import ChallengeCases from './ChallengeCases';

const tests = Array.from({ length: 12 }, (_, index) => ({
  id: `t${index + 1}`,
  label: `Caso ${index + 1}`,
  expression: `f(${index}) == 0`,
  why: `Entra ${index}. Se espera 0.`,
  failure: 'Seguilo a mano.',
}));
const exercise = { id: 'rust-403', tests } as unknown as Exercise;
const resultFailing = (...failed: string[]) =>
  ({
    success: true,
    tests: tests.map(({ id }) => ({ id, passed: !failed.includes(id) })),
  }) as unknown as LabResultV1;

describe('ChallengeCases', () => {
  it('keeps every case closed until the function runs', () => {
    render(<ChallengeCases exercise={exercise} result={null} onVariant={vi.fn()} />);
    expect(screen.queryByText(/Se espera/)).toBeNull();
    const grid = within(screen.getByRole('list', { name: 'Resultado de cada caso' }));
    expect(grid.getAllByRole('listitem')).toHaveLength(12);
    expect(grid.getByText('Caso 12: sin resultado')).toBeInTheDocument();
  });

  it('opens only the first case that does not pass', () => {
    render(
      <ChallengeCases exercise={exercise} result={resultFailing('t9', 't7')} onVariant={vi.fn()} />,
    );
    expect(screen.getByRole('heading', { name: 'Caso 7: el primero que no pasa' })).toBeVisible();
    expect(screen.getByText('Entra 6. Se espera 0.')).toBeVisible();
    expect(screen.queryByText('Entra 8. Se espera 0.')).toBeNull();
    expect(screen.getByText('Caso 9: no pasa')).toBeInTheDocument();
    expect(screen.getByText('Caso 8: pasa')).toBeInTheDocument();
  });

  it('opens the case where the program was cut, and leaves the next ones without a result', () => {
    const cut = { ...resultFailing('t7', 't8', 't9', 't10', 't11', 't12'), success: false };
    render(<ChallengeCases exercise={exercise} result={cut} onVariant={vi.fn()} />);
    expect(screen.getByRole('heading', { name: 'Caso 7: el primero que no pasa' })).toBeVisible();
    expect(screen.getByText('Caso 6: pasa')).toBeInTheDocument();
    expect(screen.getByText('Caso 7: no pasa')).toBeInTheDocument();
    expect(screen.getByText('Caso 8: sin resultado')).toBeInTheDocument();
  });

  it('opens none when the program did not even compile', () => {
    const broken = { ...resultFailing(...tests.map(({ id }) => id)), success: false };
    render(<ChallengeCases exercise={exercise} result={broken} onVariant={vi.fn()} />);
    expect(screen.queryByRole('heading')).toBeNull();
    expect(screen.getByText('Caso 1: sin resultado')).toBeInTheDocument();
  });

  it('offers the case that does not pass as the case of the student', async () => {
    const onVariant = vi.fn();
    render(
      <ChallengeCases exercise={exercise} result={resultFailing('t7')} onVariant={onVariant} />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Usarlo como caso propio' }));
    expect(onVariant).toHaveBeenCalledWith('t7');
  });
});
