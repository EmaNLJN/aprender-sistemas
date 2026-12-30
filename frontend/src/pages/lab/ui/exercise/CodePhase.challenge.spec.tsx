import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Exercise, HarnessTemplates, LabRecord } from '../../../../entities/exercise';
import type { ExerciseRunner } from '../../../../features/run-exercise';

vi.mock('../../../../shared/ui/code-editor', () => ({
  useCodeEditor: () => ({ hostRef: { current: null }, editor: {} }),
}));
vi.mock('../../../../entities/exercise', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  labStore: { getProgress: () => ({ records: {} }), storageAvailable: () => true },
}));

const { default: CodePhase } = await import('./CodePhase');

const tests = Array.from({ length: 10 }, (_, index) => ({
  id: `t${index + 1}`,
  label: `Caso ${index + 1}`,
  expression: `suma(${index}) == ${index}`,
  why: `Entra ${index}. Se espera ${index}.`,
  failure: 'Seguilo a mano.',
}));
const challenge = {
  id: 'rust-403',
  topicId: 'rust-essentials-diy-challenges-structures',
  language: 'rust',
  starter: 'fn suma() { todo!() }',
  solution: 'fn suma() { la_solucion() }',
  why: 'Te llega un número.\nLos negativos no cuentan.',
  instructions: ['Hay hasta 100 números.'],
  hints: ['Una.'],
  tests,
  review: { success: 'Bien.', pitfall: 'Cuidado.' },
  transfer: 'Otra vuelta.',
} as unknown as Exercise;

const runState = { status: 'idle' };
const runner = {
  state: {
    getState: () => runState,
    getInitialState: () => runState,
    subscribe: () => () => undefined,
  },
} as unknown as ExerciseRunner;
const templates: HarnessTemplates = { rust: '{{code}}{{#tests}}\n// {{id}}\n{{/tests}}', go: '' };

const recordWhere = (passes: (id: string) => boolean): LabRecord => ({
  draft: 'fn suma() { mia() }',
  result: {
    code: 'fn suma() { mia() }',
    success: true,
    stdout: '',
    stderr: '',
    transportError: false,
    tests: tests.map(({ id }) => ({ id, passed: passes(id) })),
    time: 1,
    customTest: '',
    customPassed: false,
  },
});

const renderWith = (record: LabRecord) =>
  render(
    <CodePhase
      exercise={challenge}
      record={record}
      runner={runner}
      running={false}
      runningHere={false}
      harness={{ current: () => templates, subscribe: () => () => undefined }}
      notify={vi.fn()}
      onPhase={vi.fn()}
    />,
  );
const NO_SOLUTION = /la solución razonada se abre cuando tu función pasa todos los casos/;

describe('the code of a challenge', () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('gives the rules, the examples and the constraints next to the editor', () => {
    renderWith({});

    expect(screen.getByRole('heading', { name: 'Reglas' })).toBeVisible();
    expect(screen.getByText('Los negativos no cuentan.')).toBeVisible();
    expect(screen.getByText('Entra 2. Se espera 2.')).toBeVisible();
    expect(screen.getByText('Hay hasta 100 números.')).toBeVisible();
  });

  it.each([
    ['before running it', {}],
    ['while a case does not pass', recordWhere((id) => id !== 't7')],
  ])('does not show the solution nor the program with the cases %s', (_, record) => {
    const { container } = renderWith(record);

    expect(screen.getByText(NO_SOLUTION)).toBeVisible();
    expect(screen.queryByText('Ver una solución razonada')).toBeNull();
    expect(screen.queryByText('Ver el programa completo y sus pruebas')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Copiar programa completo' })).toBeNull();
    expect(container).not.toHaveTextContent('la_solucion');
    expect(container).not.toHaveTextContent('Entra 9.');
  });

  it('opens both when every case passes', () => {
    renderWith(recordWhere(() => true));

    expect(screen.queryByText(NO_SOLUTION)).toBeNull();
    expect(screen.getByText('Ver una solución razonada')).toBeVisible();
    expect(screen.getByText('Ver el programa completo y sus pruebas')).toBeVisible();
  });
});
