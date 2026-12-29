import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { Exercise, ExerciseLanguage } from '../../../../entities/exercise';
import { createLabSession, type LabSession } from '../../model/lab-session';

const fakes = vi.hoisted(() => ({ available: true, loadWarning: '' }));
vi.mock('../../../../entities/exercise', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  labStore: {
    getProgress: () => ({ records: {}, selected: { rust: null, go: null } }),
    storageAvailable: () => fakes.available,
    loadWarning: () => fakes.loadWarning,
  },
}));

const { default: LabMap } = await import('./LabMap');

const catalog = [
  {
    id: 'rust-01',
    language: 'rust',
    topicId: 'a',
    topic: 'Memoria',
    stage: 1,
    title: 'Uno',
    intro: 'memoria',
    why: '',
    objective: '',
  },
  {
    id: 'rust-02',
    language: 'rust',
    topicId: 'b',
    topic: 'Errores',
    stage: 5,
    title: 'Dos',
    intro: '',
    why: '',
    objective: '',
  },
] as unknown as Exercise[];

interface HarnessProps {
  language?: ExerciseLanguage;
  onOpen?: (id: string) => void;
}

const Harness = ({ language = 'rust', onOpen = vi.fn() }: HarnessProps) => {
  const [session, setSession] = useState<LabSession>(() => createLabSession());
  return (
    <LabMap
      language={language}
      catalog={catalog}
      filters={session.filters}
      selectedId={null}
      notify={vi.fn()}
      onSessionChange={(change) => setSession(change)}
      onOpen={onOpen}
    />
  );
};

describe('LabMap', () => {
  it('names the search in the same status region after a level (X1, X2)', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const status = document.getElementById('lab-filter-status');

    await user.type(screen.getByRole('searchbox', { name: 'Buscar ejercicios' }), 'memoria');
    await user.click(screen.getByRole('button', { name: /^Inicial/ }));

    expect(document.getElementById('lab-filter-status')).toBe(status);
    expect(status).toHaveTextContent('1 desafíos visibles para tu búsqueda.');
    expect(screen.getByRole('button', { name: /^Inicial/ })).toHaveFocus();
  });

  it('warns when the storage is not available', () => {
    fakes.available = false;
    render(<Harness />);

    expect(
      screen.getByText(
        'El guardado local no está disponible. Exportá tu progreso desde Método antes de cerrar.',
      ),
    ).toBeInTheDocument();
  });

  it('shows the warning of a degraded load', () => {
    fakes.loadWarning = 'Se descartó 1 registro del laboratorio que no se pudo leer.';

    render(<Harness />);

    expect(
      screen.getByText(
        'Se descartó 1 registro del laboratorio que no se pudo leer. Exportá tu progreso desde Método para conservar lo que sigue.',
      ),
    ).toBeInTheDocument();
  });

  it('keeps a stable title and opens the challenge of today from the hero', async () => {
    const onOpen = vi.fn();
    render(<Harness onOpen={onOpen} />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Aprendé tocando');
    await userEvent.click(screen.getByRole('button', { name: 'Entrar al laboratorio' }));

    expect(onOpen).toHaveBeenCalledWith('rust-01');
  });

  it('titles the topics with what the chosen level offers', async () => {
    render(<Harness />);

    await userEvent.click(screen.getByRole('button', { name: /^Inicial/ }));

    expect(
      screen.getByRole('heading', { level: 2, name: 'Entendé las piezas' }),
    ).toBeInTheDocument();
  });

  it('offers the kernel kit in Rust, with all the levels and with the DIY topics', async () => {
    render(<Harness />);
    const kit = () => screen.queryByRole('link', { name: 'Descargar el kit (ZIP)' });

    expect(kit()).toHaveAttribute('href', '/kits/tu-kernel.zip');
    expect(kit()).toHaveAttribute('download');

    await userEvent.click(screen.getByRole('button', { name: /^Inicial/ }));
    expect(kit()).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /^DIY/ }));
    expect(kit()).toBeInTheDocument();
  });

  it('does not offer the kernel kit in Go: the kernel is only in Rust', () => {
    render(<Harness language="go" />);

    expect(screen.queryByRole('link', { name: 'Descargar el kit (ZIP)' })).not.toBeInTheDocument();
  });
});
