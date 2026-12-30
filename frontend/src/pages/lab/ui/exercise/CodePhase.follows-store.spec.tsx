import { EditorView } from '@codemirror/view';
import { act, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from 'zustand';
import { labStore, type Exercise, type LabRecord } from '../../../../entities/exercise';
import type { ExerciseRunner } from '../../../../features/run-exercise';
import CodePhase from './CodePhase';

vi.mock('../../model/mission-engines', async () => {
  const { labStore: store } = await import('../../../../entities/exercise');
  return { saveLab: () => store.save() };
});

const exercise = {
  id: 'rust-01',
  topicId: 'rust-basics',
  language: 'rust',
  starter: 'fn inicio() {}',
  solution: 'fn solucion() {}',
  instructions: ['Hacelo.'],
  hints: ['Una.'],
  tests: [{ id: 't1', label: 'Caso', expression: 'true', why: 'Porque.', failure: 'Falla.' }],
  review: { success: 'Bien.', pitfall: 'Cuidado.' },
  transfer: 'Otra vuelta.',
} as unknown as Exercise;
const idle = { status: 'idle' };
const runner = {
  state: { getState: () => idle, getInitialState: () => idle, subscribe: () => () => undefined },
} as unknown as ExerciseRunner;
const harness = { current: () => null, subscribe: () => () => undefined };

labStore.open({ byId: new Map([[exercise.id, exercise]]) });

// Like LabPage, draws the phase again with the record of the store on every change.
const Phase = () => {
  useStore(labStore.changes, (state) => state.revision);
  return (
    <CodePhase
      exercise={exercise}
      record={labStore.getProgress().records[exercise.id] ?? {}}
      runner={runner}
      running={false}
      runningHere={false}
      harness={harness}
      notify={() => undefined}
      onPhase={() => undefined}
    />
  );
};

function arriveFromTheServer(record: LabRecord): void {
  act(() => {
    labStore.applyImport({
      state: { version: 1, records: { 'rust-01': record }, selected: { rust: null, go: null } },
      lossy: false,
    });
  });
}

const storedDraft = () => labStore.getProgress().records['rust-01']?.draft;

function renderPhase() {
  render(<Phase />);
  const view = EditorView.findFromDOM(document.querySelector('.cm-editor')!)!;
  const typeAtTheEnd = (text: string) =>
    act(() => {
      const from = view.state.doc.length;
      view.dispatch({
        changes: { from, insert: text },
        selection: { anchor: from + text.length },
        userEvent: 'input.type',
      });
    });
  return { view, typeAtTheEnd, shown: () => view.state.doc.toString() };
}

beforeEach(() => {
  localStorage.clear();
  labStore.reset();
  Element.prototype.scrollIntoView = vi.fn();
});

describe('the code editor follows the lab store', () => {
  it('shows the draft that replaced the stored one, and the next key adds to it', () => {
    const { typeAtTheEnd, shown } = renderPhase();
    typeAtTheEnd(' // acá');

    arriveFromTheServer({ draft: 'fn otro_dispositivo() {}' });

    expect(shown()).toBe('fn otro_dispositivo() {}');
    typeAtTheEnd('z');
    expect(storedDraft()).toBe('fn otro_dispositivo() {}z');
  });

  it('goes back to the starter when the stored draft is removed, without saving a draft', () => {
    const { typeAtTheEnd, shown } = renderPhase();
    typeAtTheEnd(' // acá');

    arriveFromTheServer({});

    expect(shown()).toBe('fn inicio() {}');
    expect(storedDraft()).toBeUndefined();
  });

  it('makes one transaction and one save for each own key', () => {
    const { view, typeAtTheEnd } = renderPhase();
    const save = vi.spyOn(labStore, 'save');
    const update = vi.spyOn(view, 'update');

    typeAtTheEnd('z');

    expect(update).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledTimes(1);
    save.mockRestore();
  });

  it('leaves an emptied editor empty', () => {
    const { view, shown } = renderPhase();

    act(() => {
      view.dispatch({ changes: { from: 0, to: view.state.doc.length }, userEvent: 'delete' });
    });

    expect(shown()).toBe('');
    expect(screen.getByText('Borrador guardado')).toBeInTheDocument();
  });
});

const customInput = () =>
  screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Tu hipótesis en Rust' });
const customPanel = () => customInput().closest('details')!;
const storedCustomTest = () => labStore.getProgress().records['rust-01']?.customTest;

describe('the custom test follows the lab store', () => {
  it('shows the text that replaced the stored one, and the next key adds to it', async () => {
    const user = userEvent.setup();
    renderPhase();
    await user.type(customInput(), 'viejo');

    arriveFromTheServer({ customTest: 'nuevo' });

    expect(customInput()).toHaveValue('nuevo');
    await user.type(customInput(), 'z');
    expect(storedCustomTest()).toBe('nuevoz');
  });

  it('keeps the cursor where the student types', async () => {
    const user = userEvent.setup();
    renderPhase();
    await user.type(customInput(), 'ac');

    await user.type(customInput(), 'b', { initialSelectionStart: 1, initialSelectionEnd: 1 });

    expect(customInput()).toHaveValue('abc');
    expect(customInput().selectionStart).toBe(2);
  });

  it('neither opens nor closes its panel when the text changes', () => {
    renderPhase();

    arriveFromTheServer({ customTest: 'nuevo' });
    expect(customPanel().open).toBe(false);

    customPanel().open = true;
    arriveFromTheServer({ customTest: '' });
    expect(customInput()).toHaveValue('');
    expect(customPanel().open).toBe(true);
  });

  it.each([
    ['writes the case of the test into an empty field', '', 'true'],
    ['keeps the case that was there', 'mi caso', 'mi caso'],
  ])('«Inventar una variante» %s, open, focused and selected', async (_name, before, after) => {
    const user = userEvent.setup();
    renderPhase();
    arriveFromTheServer({ customTest: before });

    await user.click(screen.getByRole('button', { name: 'Inventar una variante' }));

    expect(customInput()).toHaveValue(after);
    expect(storedCustomTest()).toBe(after);
    expect(customPanel().open).toBe(true);
    expect(customInput()).toHaveFocus();
    expect([customInput().selectionStart, customInput().selectionEnd]).toEqual([0, after.length]);
  });
});
