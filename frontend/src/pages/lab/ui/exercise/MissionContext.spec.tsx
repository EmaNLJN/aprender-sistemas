import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import MissionContext from './MissionContext';

const hostileTitle = 'Caché <b>"rápida"</b> & cía';

describe('MissionContext', () => {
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

  it('shows the full points and both seals of a finished campaign mission', () => {
    const { container } = render(
      <MissionContext
        typeLabel="Entrenamiento"
        context={{
          kind: 'campaign',
          href: '?mundo=rust-world-1#campana',
          title: 'Estación del robot',
          points: 30,
          code: true,
          prediction: true,
        }}
      />,
    );

    expect(container.querySelector('.quest-lab-context')).toHaveTextContent(
      '← Estación del robot30/30 XP · Entrenamiento✓ Pruebas ✓ Predicción',
    );
  });

  it('keeps each seal on its own evidence', () => {
    const { container } = render(
      <MissionContext
        typeLabel="Kata"
        context={{
          kind: 'campaign',
          href: '?mundo=rust-world-1#campana',
          title: 'Estación del robot',
          points: 20,
          code: true,
          prediction: false,
        }}
      />,
    );

    expect(container).toHaveTextContent('20/30 XP · Kata✓ Pruebas ○ Predicción');
  });

  it('marks a verified workshop core', () => {
    render(
      <MissionContext
        typeLabel="Entrenamiento"
        context={{
          kind: 'workshop',
          href: '?taller=cache&parte=build&lenguaje=rust#sistemas',
          title: 'Una caché que aprende tus visitas',
          role: 'core',
          verified: true,
        }}
      />,
    );

    expect(screen.getByText('✓ Núcleo verificado')).toBeInTheDocument();
  });
});
