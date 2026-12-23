import { fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Exercise, LabRecord } from '../../../../entities/exercise';

const fakes = vi.hoisted(() => ({
  records: {} as Record<string, LabRecord>,
  available: true,
  save: vi.fn(() => true),
  refreshEngines: vi.fn(),
}));

vi.mock('../../model/mission-engines', () => ({
  saveLab: () => {
    fakes.refreshEngines();
    return fakes.save();
  },
}));
vi.mock('../../../../entities/exercise', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  labStore: {
    getProgress: () => ({ records: fakes.records }),
    save: fakes.save,
    storageAvailable: () => fakes.available,
  },
}));

const { default: ReflectPhase } = await import('./ReflectPhase');

const exercise = {
  id: 'rust-01',
  language: 'rust',
  starter: 'fn main() {}',
  tests: [{ id: 't1' }, { id: 't2' }, { id: 't3' }],
  review: { success: 'Bien.', pitfall: 'Cuidado.' },
  transfer: 'Cambiá una condición.',
  sources: [],
} as unknown as Exercise;

function renderPhase(record: LabRecord) {
  fakes.records['rust-01'] = record;
  const props = {
    exercise,
    isLast: false,
    lastLabel: 'Volver al mapa',
    notify: vi.fn(),
    onPhase: vi.fn(),
    onNext: vi.fn(),
  };
  const view = render(<ReflectPhase {...props} record={record} />);
  return {
    ...view,
    rerenderWith: (next: LabRecord) => view.rerender(<ReflectPhase {...props} record={next} />),
  };
}

describe('ReflectPhase', () => {
  beforeEach(() => {
    fakes.records = {};
    fakes.available = true;
    vi.clearAllMocks();
  });

  it('KNOWN DEFECT (spec 021, rareza 3): shows one text drawn with 40 characters or more and another while typing', () => {
    renderPhase({ reflection: 'x'.repeat(40) });
    expect(document.getElementById('lab-reflection-status')).toHaveTextContent(
      'Explicación guardada. No la calificamos por longitud: contrastala con el razonamiento de abajo.',
    );

    fireEvent.change(screen.getByRole('textbox', { name: 'Tu explicación, en tus palabras' }), {
      target: { value: 'corta' },
    });

    expect(document.getElementById('lab-reflection-status')).toHaveTextContent(
      'Tu explicación está guardada. Contrastala con el razonamiento del revisor.',
    );
  });

  it('goes back to the drawn status after a self-assessment, as today', async () => {
    const user = userEvent.setup();
    renderPhase({});
    fireEvent.change(screen.getByRole('textbox', { name: 'Tu explicación, en tus palabras' }), {
      target: { value: 'x'.repeat(40) },
    });

    await user.click(screen.getByRole('button', { name: /^Puedo explicarlo sin mirar/ }));

    expect(document.getElementById('lab-reflection-status')).toHaveTextContent(
      'Explicación guardada. No la calificamos por longitud: contrastala con el razonamiento de abajo.',
    );
  });

  it('writes an emptied reflection as an empty text', () => {
    renderPhase({ reflection: 'mi explicación' });

    fireEvent.change(screen.getByRole('textbox', { name: 'Tu explicación, en tus palabras' }), {
      target: { value: '' },
    });

    expect(fakes.records['rust-01'].reflection).toBe('');
    expect(fakes.save).toHaveBeenCalledTimes(1);
    expect(fakes.refreshEngines).not.toHaveBeenCalled();
  });

  it('says that nothing is saved when the storage is not available', () => {
    fakes.available = false;
    renderPhase({});

    fireEvent.change(screen.getByRole('textbox', { name: 'Tu explicación, en tus palabras' }), {
      target: { value: 'no se puede guardar' },
    });

    expect(document.getElementById('lab-reflection-status')).toHaveTextContent(
      'El guardado no está disponible: exportá tu avance.',
    );
  });

  it('keeps the status region and the reasoning panel when a run solves the exercise (X1, X2)', () => {
    const view = renderPhase({});
    const region = document.getElementById('lab-reflect-status');
    const reasoning = screen
      .getByText('Contrastar con el razonamiento del revisor')
      .closest('details');
    reasoning!.open = true;

    view.rerenderWith({
      draft: 'fn main() {}',
      result: {
        success: true,
        code: 'fn main() {}',
        customTest: '',
        tests: ['t1', 't2', 't3'].map((id) => ({ id, passed: true })),
      },
    });

    expect(document.getElementById('lab-reflect-status')).toBe(region);
    expect(region).toHaveTextContent('Lo hiciste funcionar. Ahora hacelo tuyo.');
    expect(reasoning!.open).toBe(true);
  });

  it('a self-assessment saves once, announces it and keeps the focus on the chosen button (X1)', async () => {
    const user = userEvent.setup();
    renderPhase({});
    const button = screen.getByRole('button', {
      name: /^Puedo explicarlo sin mirar/,
    });

    await user.click(button);

    expect(fakes.records['rust-01']).toMatchObject({ confidence: 'confident' });
    expect(fakes.save).toHaveBeenCalledTimes(1);
    expect(button).toHaveFocus();
  });
});
