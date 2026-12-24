import { act, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { useStore } from 'zustand';
import { labStore, type Exercise } from '../../../../entities/exercise';
import ReflectPhase from './ReflectPhase';

const exercise = {
  id: 'rust-01',
  language: 'rust',
  starter: 'fn main() {}',
  tests: [{ id: 't1' }],
  review: { success: 'Bien.', pitfall: 'Cuidado.' },
  transfer: 'Cambiá una condición.',
  sources: [],
} as unknown as Exercise;

labStore.open({ byId: new Map([[exercise.id, exercise]]) });

// Like LabPage, draws the phase again with the record of the store on every change.
const Phase = () => {
  useStore(labStore.changes, (state) => state.revision);
  return (
    <ReflectPhase
      exercise={exercise}
      record={labStore.getProgress().records[exercise.id] ?? {}}
      isLast={false}
      lastLabel="Volver al mapa"
      notify={() => undefined}
      onPhase={() => undefined}
      onNext={() => undefined}
    />
  );
};

const reflection = () =>
  screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Tu explicación, en tus palabras' });

beforeEach(() => {
  localStorage.clear();
  labStore.reset();
});

describe('the reflection follows the lab store', () => {
  it('shows the text that replaced the stored one, and the next key adds to it', async () => {
    const user = userEvent.setup();
    render(<Phase />);
    await user.type(reflection(), 'viejo');

    act(() => {
      labStore.applyImport({
        state: {
          version: 1,
          records: { 'rust-01': { reflection: 'nuevo' } },
          selected: { rust: null, go: null },
        },
        lossy: false,
      });
    });

    expect(reflection()).toHaveValue('nuevo');
    await user.type(reflection(), 'z');
    expect(labStore.getProgress().records['rust-01'].reflection).toBe('nuevoz');
  });

  it('keeps the cursor where the student types, also from the second key on', async () => {
    const user = userEvent.setup();
    render(<Phase />);
    await user.type(reflection(), 'ad');

    await user.type(reflection(), 'bc', { initialSelectionStart: 1, initialSelectionEnd: 1 });

    expect(reflection()).toHaveValue('abcd');
    expect(reflection().selectionStart).toBe(3);
  });
});
