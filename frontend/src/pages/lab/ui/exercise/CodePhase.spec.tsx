import { act, render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Exercise, HarnessTemplates, LabRecord } from '../../../../entities/exercise';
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
  topicId: 'rust-basics',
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
const runState = { status: 'idle' } as { status: 'idle' | 'running' };
const runner = {
  state: {
    getState: () => runState,
    getInitialState: () => runState,
    subscribe: () => () => undefined,
  },
  run: vi.fn(),
  cancel: vi.fn(),
  abort: vi.fn(),
} as unknown as ExerciseRunner;

const templates: HarnessTemplates = {
  rust: '{{code}}\n{{#tests}}\n// {{id}} {{nonce}}\n{{/tests}}',
  go: '{{code}}',
};

function fakeHarness(initial: HarnessTemplates | null) {
  let data = initial;
  const listeners = new Set<() => void>();
  return {
    current: () => data,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    arrive(next: HarnessTemplates) {
      data = next;
      for (const listener of listeners) listener();
    },
  };
}

function renderPhase(running = false, harness = fakeHarness(templates)) {
  fakes.records['rust-01'] ??= {};
  const props = {
    exercise,
    runner,
    running,
    runningHere: running,
    harness,
    notify: vi.fn(),
    onPhase: vi.fn(),
  };
  const view = render(<CodePhase {...props} record={fakes.records['rust-01']} />);
  return {
    ...view,
    notify: props.notify,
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
    runState.status = 'idle';
    HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
      this.open = true;
    });
    HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
      this.open = false;
    });
  });

  it('brings the review into view when a run ends, and not before', () => {
    const scrolled: Element[] = [];
    Element.prototype.scrollIntoView = function (this: Element) {
      scrolled.push(this);
    };
    const view = renderPhase(true);
    expect(scrolled).toEqual([]);

    view.rerenderWith({ running: false, record: { draft: 'fn inicio() {}' } });

    expect(scrolled).toEqual([document.getElementById('lab-review')]);
  });

  it('draws the hints right under the actions, before the review', () => {
    fakes.records['rust-01'] = { hints: 1 };
    renderPhase();

    const hint = screen.getByText('Una.');
    const review = document.getElementById('lab-review')!;
    expect(hint.compareDocumentPosition(review) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
  });

  it('gives the editor its language, its limit and its accessible name', () => {
    renderPhase();

    expect(fakes.options).toMatchObject({
      language: 'rust',
      text: 'fn inicio() {}',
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

  it('announces the review politely', () => {
    renderPhase();

    expect(document.getElementById('lab-review')).toHaveAttribute('aria-live', 'polite');
  });

  it('previews the custom test as it is sent, without the spaces around it', () => {
    fakes.records['rust-01'] = { customTest: '\u00a0\u2003x == 1\u00a0' };
    renderPhase(
      false,
      fakeHarness({ rust: '{{#tests}}\n[{{expression}}]\n{{/tests}}', go: '{{code}}' }),
    );

    expect(document.getElementById('lab-program-source')!.textContent).toBe('[true]\n[x == 1]');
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

    await user.click(screen.getByRole('button', { name: 'Restaurar inicio' }));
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
    const restore = screen.getByRole('button', { name: 'Restaurar inicio' });

    await user.click(restore);
    await user.click(screen.getByRole('button', { name: 'Conservar mi código' }));

    expect(fakes.save).not.toHaveBeenCalled();
    expect(restore).toHaveFocus();
  });

  it('previews the program of the template and draws it again when the template arrives (A4 FR-029)', () => {
    const harness = fakeHarness(null);
    renderPhase(false, harness);
    const source = document.getElementById('lab-program-source')!;
    const note = document.getElementById('lab-program-note')!;
    expect(note).toHaveTextContent(
      'La vista previa no está disponible ahora: el taller todavía no mandó la plantilla del programa. Ejecutar y revisar sigue funcionando.',
    );
    expect(source).not.toBeVisible();
    expect(source).toBeEmptyDOMElement();
    expect(source).toHaveAttribute('hidden');

    act(() => harness.arrive(templates));

    expect(note).toHaveTextContent('que acá se muestra con ceros');
    expect(source).not.toHaveAttribute('hidden');
    expect(source.textContent).toBe(`fn inicio() {}\n// t1 ${'0'.repeat(32)}`);
  });

  it('without the template «Copiar programa completo» says so and copies nothing (A4 FR-029)', async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText');
    const view = renderPhase(false, fakeHarness(null));

    await user.click(screen.getByRole('button', { name: 'Copiar programa completo' }));

    expect(view.notify).toHaveBeenCalledWith(
      'Todavía no se puede copiar el programa completo: falta la plantilla del taller.',
    );
    expect(writeText).not.toHaveBeenCalled();
  });

  it('does not send a stored draft over 64 KB, from the button or from the editor (A4 FR-002)', async () => {
    const user = userEvent.setup();
    const view = renderPhase();
    fakes.records['rust-01'].draft = '€'.repeat(21_846);

    await user.click(screen.getByRole('button', { name: 'Ejecutar y revisar' }));
    act(() => fakes.options!.onRun());

    expect(runner.run).not.toHaveBeenCalled();
    expect(view.notify.mock.calls).toEqual([
      ['El taller admite programas de hasta 64 KB. Reducí el código antes de volver a ejecutar.'],
      ['El taller admite programas de hasta 64 KB. Reducí el código antes de volver a ejecutar.'],
    ]);
  });

  it('sends a draft of exactly 64 KB', async () => {
    const user = userEvent.setup();
    const view = renderPhase();
    fakes.records['rust-01'].draft = 'a'.repeat(65_536);

    await user.click(screen.getByRole('button', { name: 'Ejecutar y revisar' }));

    expect(runner.run).toHaveBeenCalledWith(exercise);
    expect(view.notify).not.toHaveBeenCalled();
  });

  it('ignores a second run while one is going, even with a draft over the limit', () => {
    const view = renderPhase();
    fakes.records['rust-01'].draft = 'a'.repeat(65_537);
    runState.status = 'running';

    act(() => fakes.options!.onRun());

    expect(runner.run).not.toHaveBeenCalled();
    expect(view.notify).not.toHaveBeenCalled();
  });

  it('speaks of the server of the workshop and links no external service (A4 FR-033)', () => {
    renderPhase();

    const disclosure = document.querySelector('.lab-run-disclosure')!;
    expect(disclosure).toHaveTextContent('tu código viaja al servidor del taller');
    expect(document.body).not.toHaveTextContent('Playground');
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('closes the review without the number of attempts and keeps the assisted note (A4 FR-038)', () => {
    fakes.records['rust-01'] = {
      attempts: 4,
      assisted: true,
      result: {
        code: 'fn inicio() {}',
        customTest: '',
        success: true,
        stdout: '',
        stderr: '',
        tests: [{ id: 't1', passed: true }],
      },
    };
    renderPhase();

    const scope = document.querySelector('.coach-scope')!;
    expect(scope).toHaveTextContent(
      'Práctica con solución de apoyo. Revisar es parte de aprender. La aprobación corresponde a estos 1 casos, no a una revisión completa de diseño.',
    );
    expect(scope).not.toHaveTextContent('intento');
  });
});
