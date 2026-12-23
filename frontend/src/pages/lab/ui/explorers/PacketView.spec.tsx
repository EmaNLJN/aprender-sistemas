import { render, screen } from '@testing-library/react';
import { userEvent, type UserEvent } from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import type { Exercise } from '../../../../entities/exercise';
import { createLabSession, type LabSession } from '../../model/lab-session';
import QuestExplorer from './QuestExplorer';

const Harness = ({ language }: { language: 'rust' | 'go' }) => {
  const [session, setSession] = useState<LabSession>(() => createLabSession());
  const id = `${language}-106`;
  return (
    <QuestExplorer
      exercise={{ id } as Exercise}
      info={{ language, mode: 'packet' }}
      state={session.questExplorers.get(id)}
      onSessionChange={(change) => setSession(change)}
    />
  );
};

const checksum = (label: 'Enviado' | 'Calculado') => screen.getByText(label).nextElementSibling;

async function press(user: UserEvent, ...names: (string | RegExp)[]) {
  for (const name of names) await user.click(screen.getByRole('button', { name }));
}

// The checksum literals come from quest-explorers-check, which verified them with zlib.crc32.
describe('the packet view (quest-explorers-check)', () => {
  it('an altered Go packet keeps the sent CRC and calculates another one', async () => {
    const user = userEvent.setup();
    render(<Harness language="go" />);

    await press(user, '0 bytes', '3 bytes', 'Alternar b0 del primer byte');

    expect(checksum('Enviado')).toHaveTextContent('0x14381A7F');
    expect(checksum('Calculado')).toHaveTextContent('0x15FA7048');
  });

  it('a Rust header with version 2 reads «0x23 = 35» and is rejected for its version', async () => {
    const user = userEvent.setup();
    render(<Harness language="rust" />);

    await press(user, 'Alternar b0 de la longitud', /^Alternar bit 5,/, /^Alternar bit 4,/);

    expect(screen.getByText('0x23 = 35')).toBeInTheDocument();
    expect(screen.getByText('Rechazado: versión distinta de 1.')).toBeInTheDocument();
  });
});
