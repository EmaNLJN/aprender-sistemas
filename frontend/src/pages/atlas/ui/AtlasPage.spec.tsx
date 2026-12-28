import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAtlasSession } from '../model/atlas-session';
import type { AtlasConcept } from '../model/types';
import AtlasPage from './AtlasPage';

const concept = (id: string, title: string, category: string): AtlasConcept => ({
  id,
  title,
  category,
  level: 'beginner',
  summary: `Resumen de ${title}.`,
  why: 'Por algo.',
  code: 'let a = 1;',
  explanation: 'Se explica.',
  comparison: 'Se compara.',
  pitfall: 'Se evita.',
  quiz: { question: '¿Cuál?', options: ['Una', 'Otra'], answer: 0, explanation: 'La una.' },
  labId: 'rust-01',
  source: { title: 'Fuente', url: 'https://example.org' },
});

const entries = [
  concept('a', 'Bindings', 'Fundamentos'),
  concept('b', 'Ownership', 'Datos y memoria'),
  concept('c', 'Sintaxis', 'Fundamentos'),
];

const renderAtlas = () =>
  render(
    <AtlasPage
      entries={entries}
      initialSession={createAtlasSession()}
      language="rust"
      onSessionChange={vi.fn()}
    />,
  );

function stubViewport(narrow: boolean) {
  vi.stubGlobal('matchMedia', () => ({
    matches: narrow,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

describe('AtlasPage', () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
    stubViewport(false);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('groups the index by area, each concept numbered by the order of the course', () => {
    renderAtlas();

    const area = screen.getByRole('list', { name: 'Fundamentos' });
    expect(
      within(area)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['01BindingsInicial', '03SintaxisInicial']);
    expect(screen.getByRole('list', { name: 'Datos y memoria' })).toBeInTheDocument();
  });

  it('keeps the index open on a wide screen', () => {
    const { container } = renderAtlas();

    expect(container.querySelector('details')).toHaveAttribute('open');
  });

  it('folds the index on a narrow screen and folds it again after choosing a concept', async () => {
    stubViewport(true);
    const user = userEvent.setup();
    const { container } = renderAtlas();
    const index = container.querySelector('details') as HTMLDetailsElement;
    expect(index).not.toHaveAttribute('open');

    await user.click(screen.getByText('Índice de conceptos'));
    expect(index).toHaveAttribute('open');
    await user.click(screen.getByRole('button', { name: /Ownership/ }));

    expect(index).not.toHaveAttribute('open');
    expect(screen.getByRole('heading', { level: 2, name: 'Ownership' })).toHaveFocus();
  });
});
