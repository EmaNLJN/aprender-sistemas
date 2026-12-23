import { render, screen } from '@testing-library/react';
import { userEvent, type UserEvent } from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import type { Exercise } from '../../../../entities/exercise';
import { createLabSession, type LabSession } from '../../model/lab-session';
import QuestExplorer from './QuestExplorer';

const NORTH = 'Ir al norte: sumar uno a y';
const EAST = 'Ir al este: sumar uno a x';
const WEST = 'Ir al oeste: restar uno a x';
const SOUTH = 'Ir al sur: restar uno a y';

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

const stat = (term: string) => screen.getByText(term, { selector: 'dt' }).nextElementSibling;
const logEntries = () => [...document.querySelectorAll('ol.qx-log li')];

async function press(user: UserEvent, ...names: string[]) {
  for (const name of names) await user.click(screen.getByRole('button', { name }));
}

describe('the robot view (quest-explorers-check)', () => {
  it('a move north from a new battery of four shows (0,1) and 3/4', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await press(user, 'Reiniciar · 4 de batería', NORTH);

    expect(stat('Posición')).toHaveTextContent('(0,1)');
    expect(stat('Batería')).toHaveTextContent('3/4');
  });

  it('a move into the wall counts no accepted step', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await press(user, WEST);

    expect(stat('Pasos aceptados')).toHaveTextContent('0');
  });

  it('two moves north and two east reach the beacon with four steps and an empty battery', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await press(user, WEST, NORTH, NORTH, EAST, EAST);

    expect(stat('Posición')).toHaveTextContent('(2,2)');
    expect(stat('Batería')).toHaveTextContent('0/4');
    expect(stat('Pasos aceptados')).toHaveTextContent('4');
    expect(
      screen.getByText('✦ Baliza alcanzada. La traza explica cómo llegaste.'),
    ).toBeInTheDocument();
  });

  it('fourteen attempts list the last six, numbered from nine', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await press(user, WEST, NORTH, NORTH, EAST, EAST, SOUTH, ...Array<string>(8).fill(NORTH));

    expect(document.querySelector('ol.qx-log')).toHaveAttribute('start', '9');
    expect(logEntries()).toHaveLength(6);
  });

  it('a right prediction says «Sí.» and a wrong one «Revisemos la regla.»', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await press(user, '(0,0), batería 4');
    expect(screen.getByText('Sí.')).toBeInTheDocument();

    await press(user, '(0,0), batería 3');
    expect(screen.getByText('Revisemos la regla.')).toBeInTheDocument();
    expect(screen.queryByText('Sí.')).not.toBeInTheDocument();
  });
});
