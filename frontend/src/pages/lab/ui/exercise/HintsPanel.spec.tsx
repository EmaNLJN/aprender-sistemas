import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Exercise, LabRecord } from '../../../../entities/exercise';

const fakes = vi.hoisted(() => ({
  records: {} as Record<string, LabRecord>,
  save: vi.fn(() => true),
}));

vi.mock('../../model/mission-engines', () => ({ saveLab: fakes.save }));
vi.mock('../../../../entities/exercise', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  labStore: { getProgress: () => ({ records: fakes.records }) },
}));

const { default: HintsPanel } = await import('./HintsPanel');
const { default: SolutionPanel } = await import('./SolutionPanel');

const exercise = {
  id: 'rust-01',
  language: 'rust',
  hints: ['Primera.', 'Segunda.', 'Tercera.'],
  solution: 'fn main() {}',
  review: { success: 'Bien.', pitfall: 'Cuidado.' },
} as unknown as Exercise;

function renderPanel(record: LabRecord) {
  fakes.records['rust-01'] = record;
  const panel = () => (
    <>
      <HintsPanel exercise={exercise} record={fakes.records['rust-01']} />
      <SolutionPanel exercise={exercise} onLoadSolution={vi.fn()} />
    </>
  );
  const view = render(panel());
  return { rerender: () => view.rerender(panel()) };
}

const solutionSummary = () => screen.getByText('Ver una solución razonada');

describe('the hints and the solution', () => {
  beforeEach(() => {
    fakes.records = {};
    vi.clearAllMocks();
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('«Otra pista» saves once, keeps the focus on the button and leaves the solution open (X1)', async () => {
    const user = userEvent.setup();
    renderPanel({ hints: 1 });
    await user.click(solutionSummary());
    fakes.save.mockClear();

    await user.click(screen.getByRole('button', { name: 'Otra pista' }));

    expect(fakes.records['rust-01'].hints).toBe(2);
    expect(fakes.save).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Otra pista' })).toHaveFocus();
    expect(solutionSummary().closest('details')!.open).toBe(true);
  });

  it('disables the button with three hints', () => {
    renderPanel({ hints: 3 });

    expect(screen.getByRole('button', { name: 'Otra pista' })).toBeDisabled();
  });

  it('KNOWN DEFECT (spec 021, rareza 6): writes every time the solution is opened, never when it closes', async () => {
    const user = userEvent.setup();
    renderPanel({});

    await user.click(solutionSummary());
    expect(fakes.save).toHaveBeenCalledTimes(1);
    expect(fakes.records['rust-01'].assisted).toBe(true);
    await user.click(solutionSummary());
    expect(fakes.save).toHaveBeenCalledTimes(1);
    await user.click(solutionSummary());
    expect(fakes.save).toHaveBeenCalledTimes(2);
  });
});
