import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import type { Exercise } from '../../../../entities/exercise';
import { createLabSession, type LabSession } from '../../model/lab-session';
import QuestExplorer from './QuestExplorer';

const Harness = () => {
  const [session, setSession] = useState<LabSession>(() => createLabSession());
  return (
    <QuestExplorer
      exercise={{ id: 'rust-103' } as Exercise}
      info={{ language: 'rust', mode: 'robot' }}
      state={session.questExplorers.get('rust-103')}
      onSessionChange={(change) => setSession(change)}
    />
  );
};

describe('QuestExplorer', () => {
  it('a move into the wall keeps its region, the focus and a closed trace (X2)', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const region = screen.getByRole('status');
    const trace = screen.getByText('Traza de decisiones · últimos 6 intentos').closest('details')!;
    trace.open = false;

    await user.click(screen.getByRole('button', { name: 'Ir al oeste: restar uno a x' }));

    expect(screen.getByRole('status')).toBe(region);
    expect(region).toHaveTextContent(
      'Intento 1. O → choque; seguís en (0,0), batería 4. La propuesta (-1,0) cruza el borde. Se rechaza antes de gastar: el estado se conserva.',
    );
    expect(screen.getByRole('button', { name: 'Ir al oeste: restar uno a x' })).toHaveFocus();
    expect(trace.open).toBe(false);
  });
});
