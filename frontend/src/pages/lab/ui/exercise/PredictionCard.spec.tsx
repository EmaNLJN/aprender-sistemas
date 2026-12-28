import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Exercise, LabRecord } from '../../../../entities/exercise';

const fakes = vi.hoisted(() => ({
  records: {} as Record<string, LabRecord>,
  save: vi.fn(() => true),
  campaignSync: vi.fn((): { xpGained?: number } => ({})),
  systemsSync: vi.fn(),
}));

vi.mock('../../../../entities/exercise', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  labStore: {
    getProgress: () => ({
      records: fakes.records,
      selected: { rust: null, go: null },
    }),
    exportState: () => ({ records: fakes.records }),
    save: fakes.save,
  },
}));
vi.mock('../../../../entities/campaign', () => ({
  campaignEngine: {
    refreshFromLab: vi.fn(),
    syncLab: fakes.campaignSync,
    canAttempt: () => ({ worldId: 'rust-world-1' }),
  },
}));
vi.mock('../../../../entities/systems-workshop', () => ({
  systemsEngine: { refreshFromLab: vi.fn(), syncLab: fakes.systemsSync },
}));

const { default: PredictionCard } = await import('./PredictionCard');

const exercise = {
  id: 'rust-02',
  language: 'rust',
  prediction: {
    question: '¿Qué imprime?',
    options: ['Uno', 'Dos'],
    answer: 1,
    explanation: 'Porque sí.',
  },
} as unknown as Exercise;

function renderCard(notify = vi.fn()) {
  fakes.records['rust-02'] ??= {};
  const view = render(
    <PredictionCard exercise={exercise} record={fakes.records['rust-02']} notify={notify} />,
  );
  return { notify, view };
}

describe('PredictionCard', () => {
  beforeEach(() => {
    fakes.records = {};
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  it('saves the right answer once and explains it in the same live region', async () => {
    const user = userEvent.setup();
    const { view } = renderCard();
    const region = document.getElementById('lab-prediction-feedback');

    await user.click(screen.getByRole('button', { name: 'Dos' }));
    view.rerender(
      <PredictionCard exercise={exercise} record={fakes.records['rust-02']} notify={vi.fn()} />,
    );

    expect(fakes.save).toHaveBeenCalledTimes(1);
    expect(fakes.records['rust-02']).toEqual({
      prediction: 1,
      predictionCorrect: true,
    });
    expect(screen.getByRole('button', { name: 'Dos' })).toHaveAttribute('aria-pressed', 'true');
    expect(document.getElementById('lab-prediction-feedback')).toBe(region);
    expect(region).toHaveTextContent('Esa es la idea.Porque sí.');
  });

  it('does not tell which answer was the right one after a wrong choice', () => {
    fakes.records['rust-02'] = { prediction: 0, predictionCorrect: false };
    renderCard();

    expect(screen.getByRole('button', { name: 'Uno' })).not.toHaveClass('is-right');
    expect(screen.getByRole('button', { name: 'Dos' })).not.toHaveClass('is-right');
  });

  it('reports a failing campaign sync once and does not throw', async () => {
    const user = userEvent.setup();
    fakes.campaignSync.mockImplementation(() => {
      throw new Error('campaña caída');
    });
    const { notify } = renderCard();

    await user.click(screen.getByRole('button', { name: 'Dos' }));

    expect(notify.mock.calls).toEqual([
      ['No se pudo actualizar campaña/Sistemas; tu resultado quedó guardado.'],
    ]);
  });

  it('announces the XP that a prediction earns in a mission', async () => {
    const user = userEvent.setup();
    fakes.campaignSync.mockReturnValue({ xpGained: 15 });
    const { notify } = renderCard();

    await user.click(screen.getByRole('button', { name: 'Dos' }));

    expect(notify.mock.calls).toEqual([['+15 XP por razonar tu predicción.']]);
  });
});
