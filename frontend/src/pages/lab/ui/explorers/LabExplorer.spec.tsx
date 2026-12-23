import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { createLabSession, type LabSession } from '../../model/lab-session';
import LabExplorer from './LabExplorer';

const Harness = ({ kind }: { kind: 'channel' | 'generic' }) => {
  const [session, setSession] = useState<LabSession>(() => createLabSession());
  return (
    <LabExplorer
      kind={kind}
      language="rust"
      state={session.labExplorer}
      onSessionChange={(change) => setSession(change)}
    />
  );
};

describe('LabExplorer', () => {
  it('channel: a producer without buffer waits, the focus moves to the consumer and the region stays (X2)', async () => {
    const user = userEvent.setup();
    render(<Harness kind="channel" />);
    const region = screen.getByRole('status');

    await user.click(screen.getByRole('button', { name: 'Paso del productor →' }));

    expect(screen.getByRole('status')).toBe(region);
    expect(region).toHaveTextContent(
      'El productor espera: sin buffer no puede completar el envío hasta que aparezca una recepción.0 mensajes entregados.',
    );
    expect(screen.getByRole('button', { name: 'Paso del productor →' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Paso del consumidor →' })).toHaveFocus();
  });

  it('generic: choosing a type keeps the focus on its select', async () => {
    const user = userEvent.setup();
    render(<Harness kind="generic" />);
    const select = screen.getByRole('combobox', { name: /^Le pasás/ });

    await user.selectOptions(select, 'record');

    expect(screen.getByRole('status')).toHaveTextContent(
      'Un struct no implementa automáticamente Ord, Eq o Display.',
    );
    expect(select).toHaveFocus();
  });
});
