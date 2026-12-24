import { act, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from 'zustand';
import { systemsEngine } from '../../../entities/systems-workshop';
import { initProbeEngine } from '../model/systems-page.factory';
import { workshopView } from '../model/workshop-views';
import ShipPart from './ShipPart';

// Like SystemsPage, draws the part again with the view of the engine on every change.
const Subscribed = () => {
  useStore(systemsEngine.changes, (state) => state.revision);
  return (
    <ShipPart
      workshop={workshopView('probe', 'rust')}
      language="rust"
      notify={vi.fn()}
      downloadKit={vi.fn()}
    />
  );
};

const note = () =>
  screen.getByRole<HTMLTextAreaElement>('textbox', {
    name: 'Dejá tu próximo experimento por escrito',
  });
const storedNote = () => workshopView('probe', 'rust').progress.note;

function arriveFromTheServer(text: string): void {
  const state = systemsEngine.exportState();
  state.records['rust:probe'] = { ...workshopView('probe', 'rust').progress, note: text };
  act(() => {
    systemsEngine.applyImport({ state, lossy: false });
  });
}

describe('the note of Sistemas follows its store', () => {
  beforeEach(() => {
    localStorage.clear();
    initProbeEngine();
  });

  it('shows the text that replaced the stored one, and the next key adds to it', async () => {
    const user = userEvent.setup();
    render(<Subscribed />);
    await user.type(note(), 'viejo');

    arriveFromTheServer('nuevo');

    expect(note()).toHaveValue('nuevo');
    await user.type(note(), 'z');
    expect(storedNote()).toBe('nuevoz');
  });

  it('keeps the cursor where the student types', async () => {
    const user = userEvent.setup();
    render(<Subscribed />);
    await user.type(note(), 'ad');

    await user.type(note(), 'bc', { initialSelectionStart: 1, initialSelectionEnd: 1 });

    expect(note()).toHaveValue('abcd');
    expect(note().selectionStart).toBe(3);
  });
});
