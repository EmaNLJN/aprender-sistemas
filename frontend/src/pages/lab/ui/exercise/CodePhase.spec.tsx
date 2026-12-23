import { render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Exercise, LabRecord } from '../../../../entities/exercise';
import type { ExerciseRunner } from '../../../../features/run-exercise';
import type { UseCodeEditorOptions } from '../../../../shared/ui/code-editor';

const fakes = vi.hoisted(() => ({
  records: {} as Record<string, LabRecord>,
  save: vi.fn(() => true),
  refreshEngines: vi.fn(),
  editor: { focus: vi.fn(), replaceText: vi.fn() },
  options: null as UseCodeEditorOptions | null,
}));

vi.mock('../../model/mission-engines', () => ({
  saveLab: () => {
    fakes.refreshEngines();
    return fakes.save();
  },
}));
vi.mock('../../../../shared/ui/code-editor', () => ({
  useCodeEditor: (options: UseCodeEditorOptions) => {
    fakes.options = options;
    return { hostRef: { current: null }, editor: fakes.editor };
  },
}));
vi.mock('../../../../entities/exercise', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  labStore: {
    getProgress: () => ({ records: fakes.records }),
    save: fakes.save,
    storageAvailable: () => true,
  },
}));

const { default: CodePhase } = await import('./CodePhase');

const exercise = {
  id: 'rust-01',
  language: 'rust',
  starter: 'fn inicio() {}',
  solution: 'fn solucion() {}',
  instructions: ['Hacelo.'],
  hints: ['Una.'],
  tests: [
    {
      id: 't1',
      label: 'Caso uno',
      expression: 'true',
      why: 'Porque.',
      failure: 'Falla.',
    },
  ],
  review: { success: 'Bien.', pitfall: 'Cuidado.' },
  transfer: 'Otra vuelta.',
} as unknown as Exercise;
const runner = {
  run: vi.fn(),
  cancel: vi.fn(),
  abort: vi.fn(),
} as unknown as ExerciseRunner;

function renderPhase(running = false) {
  fakes.records['rust-01'] ??= {};
  const props = {
    exercise,
    runner,
    running,
    runningHere: running,
    programBuilder: (_: unknown, draft: string, custom: string) => `${draft}|${custom}`,
    notify: vi.fn(),
    onPhase: vi.fn(),
  };
  const view = render(<CodePhase {...props} record={fakes.records['rust-01']} />);
  return {
    ...view,
    rerenderWith: (next: { running: boolean; record: LabRecord }) =>
      view.rerender(
        <CodePhase
          {...props}
          running={next.running}
          runningHere={next.running}
          record={next.record}
        />,
      ),
  };
}

describe('CodePhase', () => {
  beforeEach(() => {
    fakes.records = {};
    vi.clearAllMocks();
    HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
      this.open = true;
    });
    HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
      this.open = false;
    });
  });

  it('gives the editor its language, its limit and its accessible name', () => {
    renderPhase();

    expect(fakes.options).toMatchObject({
      language: 'rust',
      initialText: 'fn inicio() {}',
      maxLength: 30000,
      label: 'Editor de código Rust',
    });
  });

  it('writes each change of the editor, also an emptied draft', () => {
    renderPhase();

    fakes.options!.onChange('');

    expect(fakes.records['rust-01'].draft).toBe('');
    expect(fakes.save).toHaveBeenCalledTimes(1);
    expect(fakes.refreshEngines).not.toHaveBeenCalled();
  });

  it('keeps the review region when a run ends (X2)', () => {
    const view = renderPhase(true);
    const region = document.getElementById('lab-review');
    expect(within(region!).getByRole('button', { name: 'Cancelar ejecución' })).toBeInTheDocument();

    view.rerenderWith({
      running: false,
      record: {
        draft: 'fn inicio() {}',
        attempts: 1,
        result: {
          code: 'fn inicio() {}',
          customTest: '',
          success: true,
          stdout: '',
          stderr: '',
          tests: [{ id: 't1', passed: true }],
        },
      },
    });

    expect(document.getElementById('lab-review')).toBe(region);
    expect(region).toHaveTextContent('La idea funciona en estos casos.');
  });

  it('a transport failure shows its stored message, and the default text when it is empty (reviewStateOf keeps stderr raw)', () => {
    const view = renderPhase();
    const transportFailure = (stderr: string): LabRecord => ({
      draft: 'fn inicio() {}',
      attempts: 1,
      result: {
        code: 'fn inicio() {}',
        customTest: '',
        success: false,
        stdout: '',
        stderr,
        transportError: true,
        tests: [{ id: 't1', passed: false }],
      },
    });

    view.rerenderWith({ running: false, record: transportFailure('') });
    expect(document.getElementById('lab-review')).toHaveTextContent(
      'No llegó una respuesta del compilador. Revisá la conexión y probá de nuevo.',
    );

    view.rerenderWith({
      running: false,
      record: transportFailure('No se pudo conectar al compilador.'),
    });
    expect(document.getElementById('lab-review')).toHaveTextContent(
      'No se pudo conectar al compilador.',
    );
    expect(document.getElementById('lab-review')).not.toHaveTextContent('No llegó una respuesta');
  });

  it('confirms «Restaurar inicio» in a dialog under <body>, writes once and gives the focus to the editor', async () => {
    const user = userEvent.setup();
    renderPhase();
    fakes.records['rust-01'].draft = 'mi borrador';

    await user.click(screen.getByRole('button', { name: 'Restaurar inicio ↺' }));
    const dialog = document.getElementById('lab-confirm-dialog');
    expect(dialog?.parentElement).toBe(document.body);
    await user.click(within(dialog!).getByRole('button', { name: 'Continuar' }));

    expect(fakes.records['rust-01'].draft).toBe('fn inicio() {}');
    expect(fakes.save).toHaveBeenCalledTimes(1);
    expect(fakes.editor.replaceText).toHaveBeenCalledWith('fn inicio() {}');
    expect(fakes.editor.focus).toHaveBeenCalledTimes(1);
    expect(document.getElementById('lab-confirm-dialog')).toBeNull();
  });

  it('«Conservar mi código» writes nothing and returns the focus to the button that opened it', async () => {
    const user = userEvent.setup();
    renderPhase();
    const restore = screen.getByRole('button', { name: 'Restaurar inicio ↺' });

    await user.click(restore);
    await user.click(screen.getByRole('button', { name: 'Conservar mi código' }));

    expect(fakes.save).not.toHaveBeenCalled();
    expect(restore).toHaveFocus();
  });
});
