import { act, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createStore } from 'zustand/vanilla';
import type { Exercise, LabRecord } from '../../../../entities/exercise';
import {
  shareProgressSync,
  type ProgressSync,
  type ProgressSyncState,
} from '../../../../features/progress-sync';
import {
  type ApiRunProgress,
  type ExerciseRunner,
  type RunState,
} from '../../../../features/run-exercise';
import Review from './Review';

const exercise = {
  id: 'rust-01',
  topicId: 'rust-basics',
  language: 'rust',
  starter: 'fn inicio() {}',
  tests: [{ id: 't1', label: 'Caso uno', expression: 'true', why: 'Porque.', failure: 'Falla.' }],
  review: { success: 'Bien.', pitfall: 'Cuidado.' },
} as unknown as Exercise;
const DELAY =
  'Está tardando más de lo habitual. Podés seguir esperando o cancelar; tu código sigue guardado.';

function runningState(progress: ApiRunProgress | null): RunState<ApiRunProgress> {
  return { status: 'running', exerciseId: 'rust-01', progress };
}

function renderRunning() {
  const state = createStore<RunState<ApiRunProgress>>(() => runningState(null));
  const cancel = vi.fn();
  const runner = { state, cancel } as unknown as ExerciseRunner<ApiRunProgress>;
  render(
    <Review
      exercise={exercise}
      record={{}}
      running
      runner={runner}
      onVariant={vi.fn()}
      onPhase={vi.fn()}
    />,
  );
  const report = (progress: ApiRunProgress) =>
    act(() => state.setState(runningState(progress), true));
  return {
    state,
    cancel,
    report,
    line: () => document.getElementById('lab-run-line')!,
    announcement: () => document.getElementById('lab-run-announcement')!,
    delay: () => document.getElementById('lab-run-delay')!,
    button: () => screen.getByRole('button', { name: 'Cancelar ejecución' }),
  };
}

describe('the review while a run waits (A4 FR-036 and FR-039)', () => {
  it('starts with the line, the announcement and a hidden delay notice', () => {
    const view = renderRunning();

    expect(view.line()).toHaveTextContent('Ejecutando código real…');
    expect(view.line()).toHaveAttribute('aria-live', 'off');
    expect(view.announcement()).toBeEmptyDOMElement();
    expect(view.announcement()).toHaveClass('sr-only');
    expect(view.delay()).not.toBeVisible();
    expect(view.delay()).toHaveClass('exercise-box');
  });

  it('announces the run once the server says that it runs', () => {
    const view = renderRunning();

    view.report({ phase: { kind: 'running' }, delayed: false });

    expect(view.announcement()).toHaveTextContent('Ejecutando código real…');
  });

  it('a new place in the queue changes the line, not the announcement nor the button', () => {
    const view = renderRunning();
    view.report({ phase: { kind: 'queued', position: 3 }, delayed: false });
    const announced = view.announcement().firstChild;
    const button = view.button();
    button.focus();

    view.report({ phase: { kind: 'queued', position: 1 }, delayed: false });

    expect(view.line()).toHaveTextContent('En la fila del taller: sos el número 1.');
    expect(view.announcement()).toHaveTextContent('En la fila del taller.');
    expect(view.announcement().firstChild).toBe(announced);
    expect(view.button()).toBe(button);
    expect(button).toHaveFocus();
  });

  it('adds the delay notice in the same node and keeps the cancel button', async () => {
    const user = userEvent.setup();
    const view = renderRunning();
    const delay = view.delay();

    view.report({ phase: { kind: 'running' }, delayed: true });
    await user.click(view.button());

    expect(view.delay()).toBe(delay);
    expect(delay).toHaveTextContent(DELAY);
    expect(delay).toBeVisible();
    expect(view.cancel).toHaveBeenCalledTimes(1);
  });

  it('says when it will try again while it waits its turn', () => {
    const view = renderRunning();

    view.report({ phase: { kind: 'waiting-turn', retryInSeconds: 3 }, delayed: false });

    expect(view.line()).toHaveTextContent(
      'Esperando turno para ejecutar: vuelvo a intentar en 3 s.',
    );
    expect(view.announcement()).toHaveTextContent('Esperando turno para ejecutar.');
  });
});

const PASSED: LabRecord = {
  draft: 'fn resuelto() {}',
  result: {
    code: 'fn resuelto() {}',
    time: 1,
    success: true,
    transportError: false,
    tests: [{ id: 't1', passed: true }],
    customTest: '',
    customPassed: false,
    stderr: '',
    stdout: '',
  },
};

function renderFinished(record: LabRecord = PASSED) {
  render(
    <Review
      exercise={{ ...exercise, transfer: 'Otra.' }}
      record={record}
      running={false}
      runner={{} as ExerciseRunner<ApiRunProgress>}
      onVariant={vi.fn()}
      onPhase={vi.fn()}
    />,
  );
}

// The engine as the review reads it: a row per exercise, and a state that changes with each answer.
function sharedEngine(attempts: Record<string, number>, lastAttemptId: number | null = null) {
  const state = createStore<Pick<ProgressSyncState, 'unsentCount'>>(() => ({ unsentCount: 0 }));
  const exerciseSummary = (id: string) =>
    id in attempts ? { attemptCount: attempts[id], lastAttemptId } : null;
  shareProgressSync({ state, exerciseSummary } as unknown as ProgressSync);
  const answer = () => act(() => state.setState({ unsentCount: 0 }));
  return { attempts, answer };
}

it('says how the run went before it lists the cases', () => {
  renderFinished();

  const verdict = screen.getByRole('heading', { level: 3 });
  const firstCase = screen.getByText('Caso uno');
  expect(verdict.compareDocumentPosition(firstCase) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
});

const closing = () => screen.getByText(/Revisar es parte de aprender\./);
const APPROVAL = 'La aprobación corresponde a estos 1 casos, no a una revisión completa de diseño.';

describe('the attempts in the finished review (D1c-6)', () => {
  afterEach(() => shareProgressSync(null));

  it.each([
    [1, '1 intento. '],
    [3, '3 intentos. '],
  ])('counts %i before the closing line', (count, line) => {
    sharedEngine({ 'rust-01': count });

    renderFinished();

    expect(closing().textContent).toBe(`${line}Revisar es parte de aprender. ${APPROVAL}`);
  });

  const fromServer: LabRecord = { ...PASSED, result: { ...PASSED.result!, attemptId: 7 } };
  const closingLine = `Revisar es parte de aprender. ${APPROVAL}`;

  it('never says «0 intentos»', () => {
    sharedEngine({ 'rust-01': 0 });

    renderFinished();

    expect(closing().textContent).toBe(closingLine);
  });

  it.each([
    ['the account has not counted this run yet', 6],
    ['the account knows of no run', null],
  ])('says nothing while %s', (_, lastAttemptId) => {
    sharedEngine({ 'rust-01': 2 }, lastAttemptId);

    renderFinished(fromServer);

    expect(closing().textContent).toBe(closingLine);
  });

  it.each([7, 9])('counts them once the account includes this run (%i)', (lastAttemptId) => {
    sharedEngine({ 'rust-01': 3 }, lastAttemptId);

    renderFinished(fromServer);

    expect(closing().textContent).toBe(`3 intentos. ${closingLine}`);
  });

  it('puts them between the support notice and the closing line', () => {
    sharedEngine({ 'rust-01': 2 });

    renderFinished({ ...PASSED, assisted: true });

    expect(closing().textContent).toBe(
      `Práctica con solución de apoyo. 2 intentos. Revisar es parte de aprender. ${APPROVAL}`,
    );
  });

  it.each([
    ['there is no engine', () => undefined],
    ['the copy has no row of the exercise', () => void sharedEngine({ 'go-01': 4 })],
  ])('keeps the line as it was when %s', (_, share) => {
    share();

    renderFinished();

    expect(closing().textContent).toBe(`Revisar es parte de aprender. ${APPROVAL}`);
  });

  it('counts again when the engine hears from the server', () => {
    const engine = sharedEngine({});
    renderFinished();

    engine.attempts['rust-01'] = 1;
    engine.answer();

    expect(closing().textContent).toBe(`1 intento. Revisar es parte de aprender. ${APPROVAL}`);
  });
});
