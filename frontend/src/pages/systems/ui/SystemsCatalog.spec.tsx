import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { saveCatalogFilter } from '../model/systems-session';
import { initProbeEngine, workshopFactory } from '../model/systems-page.factory';
import { workshopViews } from '../model/workshop-views';
import SystemsCatalog from './SystemsCatalog';

const PROBE_TITLES = /^(Una sonda de prueba|Un registro previo)$/;

function seedCatalog() {
  initProbeEngine([
    workshopFactory.build({ id: 'probe', title: 'Una sonda de prueba', category: 'machine' }),
    workshopFactory.build({ id: 'wal', title: 'Un registro previo', category: 'infra' }),
  ]);
  return workshopViews('rust');
}

describe('SystemsCatalog', () => {
  beforeEach(() => {
    localStorage.clear();
    saveCatalogFilter({ family: 'all', query: '' });
  });

  it('counts the workshops, the cores and the completed ones', () => {
    render(
      <SystemsCatalog
        language="rust"
        workshops={seedCatalog()}
        returnFocusTo={null}
        onOpen={vi.fn()}
      />,
    );

    expect(screen.getByText('2 talleres')).toBeInTheDocument();
    expect(screen.getByText('4 núcleos programables')).toBeInTheDocument();
    expect(screen.getByText('0 / 2')).toBeInTheDocument();
    expect(
      screen.getByRole('progressbar', {
        name: 'Talleres con modelo, código y checkpoint completados',
      }),
    ).toHaveAttribute('max', '2');
  });

  it('lists each workshop under the heading of its family', () => {
    render(
      <SystemsCatalog
        language="rust"
        workshops={seedCatalog()}
        returnFocusTo={null}
        onOpen={vi.fn()}
      />,
    );

    const infra = screen.getByRole('region', { name: 'Datos e infraestructura' });
    expect(within(infra).getByRole('heading', { level: 4 })).toHaveTextContent(
      'Un registro previo',
    );
    expect(
      screen.queryByRole('region', { name: 'Gráficos, álgebra y juegos' }),
    ).not.toBeInTheDocument();
  });

  it('suggests from the top a workshop that still lacks a seal', async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    const workshops = seedCatalog();
    render(
      <SystemsCatalog
        language="rust"
        workshops={[{ ...workshops[0], completed: true }, workshops[1]]}
        returnFocusTo={null}
        onOpen={onOpen}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Empezá por «Un registro previo»' }));

    expect(onOpen).toHaveBeenCalledWith('wal');
  });

  it('suggests the cache workshop first, the gentlest way in', () => {
    initProbeEngine([
      workshopFactory.build({ id: 'pc', title: 'Una máquina entera' }),
      workshopFactory.build({ id: 'cache', title: 'Una caché' }),
    ]);
    render(
      <SystemsCatalog
        language="rust"
        workshops={workshopViews('rust')}
        returnFocusTo={null}
        onOpen={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: 'Empezá por «Una caché»' })).toBeInTheDocument();
  });

  it('writes each summary pill as a single text node', () => {
    const { container } = render(
      <SystemsCatalog
        language="rust"
        workshops={seedCatalog()}
        returnFocusTo={null}
        onOpen={vi.fn()}
      />,
    );

    const pills = container.querySelectorAll('.sys-pills li');
    expect(pills).toHaveLength(3);
    pills.forEach((pill) => expect(pill.childNodes).toHaveLength(1));
  });

  it('writes the row and progress texts as single text nodes', () => {
    const { container } = render(
      <SystemsCatalog
        language="rust"
        workshops={seedCatalog()}
        returnFocusTo={null}
        onOpen={vi.fn()}
      />,
    );

    const texts = container.querySelectorAll(
      '.sys-row-meta, .sys-overview-progress strong, .sys-overview-progress span',
    );
    expect(texts).toHaveLength(4);
    texts.forEach((text) => expect(text.childNodes).toHaveLength(1));
  });

  it('filters by family with aria-pressed, keeps the focus and keeps the counter node', async () => {
    const user = userEvent.setup();
    render(
      <SystemsCatalog
        language="rust"
        workshops={seedCatalog()}
        returnFocusTo={null}
        onOpen={vi.fn()}
      />,
    );
    const counter = screen.getByText('2 talleres para explorar');

    await user.click(screen.getByRole('button', { name: 'Datos e infraestructura' }));

    expect(screen.getByRole('button', { name: 'Datos e infraestructura' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Datos e infraestructura' })).toHaveFocus();
    expect(counter).toHaveTextContent('1 talleres para explorar');
    expect(screen.getAllByRole('button', { name: PROBE_TITLES })).toHaveLength(1);
  });

  it('shows the empty state and «Ver todos los talleres» clears the filter and focuses the search box', async () => {
    const user = userEvent.setup();
    render(
      <SystemsCatalog
        language="rust"
        workshops={seedCatalog()}
        returnFocusTo={null}
        onOpen={vi.fn()}
      />,
    );
    await user.type(screen.getByRole('searchbox', { name: 'Buscar talleres de sistemas' }), 'zzzz');
    expect(screen.getByRole('heading', { name: 'No aparece ese taller.' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Ver todos los talleres' }));

    expect(screen.getByRole('searchbox', { name: 'Buscar talleres de sistemas' })).toHaveValue('');
    expect(screen.getByRole('searchbox', { name: 'Buscar talleres de sistemas' })).toHaveFocus();
    expect(screen.getAllByRole('button', { name: PROBE_TITLES })).toHaveLength(2);
  });

  it('keeps the family and the search across mounts', async () => {
    const user = userEvent.setup();
    const first = render(
      <SystemsCatalog
        language="rust"
        workshops={seedCatalog()}
        returnFocusTo={null}
        onOpen={vi.fn()}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Datos e infraestructura' }));
    await user.type(
      screen.getByRole('searchbox', { name: 'Buscar talleres de sistemas' }),
      'registro',
    );
    first.unmount();

    render(
      <SystemsCatalog
        language="rust"
        workshops={seedCatalog()}
        returnFocusTo={null}
        onOpen={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: 'Datos e infraestructura' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('searchbox', { name: 'Buscar talleres de sistemas' })).toHaveValue(
      'registro',
    );
  });

  it('opens a workshop by its id', async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    render(
      <SystemsCatalog
        language="rust"
        workshops={seedCatalog()}
        returnFocusTo={null}
        onOpen={onOpen}
      />,
    );

    await user.click(screen.getAllByRole('button', { name: PROBE_TITLES })[1]);

    expect(onOpen).toHaveBeenCalledWith('wal');
  });

  it('focuses the row button of the workshop it returns from', () => {
    render(
      <SystemsCatalog
        language="rust"
        workshops={seedCatalog()}
        returnFocusTo="wal"
        onOpen={vi.fn()}
      />,
    );

    expect(screen.getAllByRole('button', { name: PROBE_TITLES })[1]).toHaveFocus();
  });

  it('focuses the search box when the session filter hides the workshop it returns from', () => {
    saveCatalogFilter({ family: 'machine', query: '' });

    render(
      <SystemsCatalog
        language="rust"
        workshops={seedCatalog()}
        returnFocusTo="wal"
        onOpen={vi.fn()}
      />,
    );

    expect(screen.getByRole('searchbox', { name: 'Buscar talleres de sistemas' })).toHaveFocus();
  });
});
