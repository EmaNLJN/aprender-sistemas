import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import MissionContext from './MissionContext';

const hostileTitle = 'Caché <b>"rápida"</b> & cía';

describe('MissionContext (the escape scenarios of lab-bridge-check)', () => {
  it('shows a hostile workshop title as text, never as markup', () => {
    const { container } = render(
      <MissionContext
        typeLabel="Entrenamiento"
        context={{
          kind: 'workshop',
          href: '?taller=cache&parte=build&lenguaje=rust#sistemas',
          title: hostileTitle,
          role: 'core',
          verified: false,
        }}
      />,
    );

    expect(screen.getByRole('link')).toHaveTextContent(`← ${hostileTitle}`);
    expect(container.querySelector('b')).toBeNull();
  });

  it('shows the campaign points, the type and the two seals', () => {
    const { container } = render(
      <MissionContext
        typeLabel="Entrenamiento"
        context={{
          kind: 'campaign',
          href: '?mundo=rust-world-1#campana',
          title: hostileTitle,
          points: 0,
          code: false,
          prediction: false,
        }}
      />,
    );

    expect(container.querySelector('.quest-lab-context')).toHaveTextContent(
      `← ${hostileTitle}0/30 XP · Entrenamiento○ Pruebas ○ Predicción`,
    );
    expect(container.querySelector('b')).toBeNull();
  });
});
