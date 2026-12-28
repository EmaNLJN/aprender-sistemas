import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { ApiFailure } from '../../../shared/api/http';
import type { BarChart } from '../model/bar-chart';
import type { TitleSource } from '../model/content-titles';
import AggregateNotes from './AggregateNotes';
import { ContentTitlesProvider } from './content-titles-context';
import Distribution from './Distribution';
import Figures from './Figures';
import { PeriodProvider, usePeriod } from './period-context';
import PeriodForm from './PeriodForm';
import RateCell from './RateCell';
import SeriesChart from './SeriesChart';
import StatsFailure from './StatsFailure';
import StatsTable from './StatsTable';

const OCTOBER = {
  from: '2026-10-01',
  to: '2026-10-07',
  granularity: 'day',
  timezone: 'America/Argentina/Buenos_Aires',
} as const;
const SOURCE: TitleSource = {
  essentials: {},
  lab: {
    rust: [
      {
        id: 'rust-01',
        title: 'La energía del reactor',
        tests: [],
        prediction: { options: ['Devuelve 21 siempre', 'No compila', 'Ignora el punto y coma'] },
      },
    ],
  },
  quests: {},
  cores: {},
  campaign: {},
  workshops: {},
  guide: { resources: [], tracks: {} },
};

const ChosenPeriod = () => {
  const { period } = usePeriod();
  return <p aria-label="Período elegido">{JSON.stringify(period)}</p>;
};

function renderForm(failure: ApiFailure | null, withGranularity = true) {
  render(
    <PeriodProvider>
      <PeriodForm shown={OCTOBER} withGranularity={withGranularity} failure={failure} />
      <ChosenPeriod />
    </PeriodProvider>,
  );
  return userEvent.setup();
}

describe('a table of figures', () => {
  it('names its table and its scrolling region after its title, with column and row headers', () => {
    render(
      <StatsTable
        title="Catálogos"
        note="Fuente: Estado actual."
        rows={[{ code: 'lab', started: 3 }]}
        rowKey={(row) => row.code}
        rowHeader={{ header: 'Catálogo', cell: (row) => row.code }}
        columns={[{ header: 'Empezaron', cell: (row) => row.started }]}
      />,
    );
    const table = screen.getByRole('table', { name: 'Catálogos' });
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual(['Catálogo', 'Empezaron']);
    expect(within(table).getByRole('rowheader', { name: 'lab' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Catálogos' })).toHaveAttribute('tabindex', '0');
    expect(screen.getByText('Fuente: Estado actual.')).toBeInTheDocument();
  });

  it('says that there is nothing to show instead of drawing a table without rows', () => {
    render(
      <StatsTable
        title="Pistas reveladas"
        rows={[]}
        rowKey={String}
        rowHeader={{ header: 'Pistas', cell: String }}
        columns={[]}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Pistas reveladas' })).toBeInTheDocument();
    expect(screen.getByText('No hay datos para mostrar.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('lists figures with their source', () => {
    render(
      <Figures
        title="Actividad"
        items={[{ label: 'Nunca tuvieron actividad', value: '1', source: 'Estado actual' }]}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Actividad' })).toBeInTheDocument();
    expect(screen.getByRole('term')).toHaveTextContent('Nunca tuvieron actividad');
    expect(screen.getByRole('definition')).toHaveTextContent('1Estado actual');
  });
});

describe('a rate', () => {
  it('says «—» with a name when there is no n', () => {
    render(<RateCell numerator={0} n={0} label="Acierto" />);
    expect(screen.getByRole('img', { name: 'sin datos' })).toHaveTextContent('—');
  });

  it('marks a small sample and draws no bar', () => {
    render(<RateCell numerator={2} n={3} label="Acierto" />);
    expect(screen.getByText('2 de 3')).toBeInTheDocument();
    expect(screen.getByText('Muestra chica')).toBeInTheDocument();
    expect(screen.queryByRole('meter')).toBeNull();
  });

  it('draws a named bar from five on', () => {
    render(<RateCell numerator={4} n={8} label="Acierto" />);
    expect(screen.getByRole('meter', { name: 'Acierto: 4 de 8' })).toHaveAttribute('value', '4');
  });
});

describe('a distribution of options', () => {
  it('says how many answers there were and hides the spread under five', () => {
    render(
      <Distribution
        owner="exercise"
        ownerId="rust-01"
        spread={{ answered: 1, options: [{ option: 2, students: 1 }] }}
        label="Opciones"
      />,
    );
    expect(
      screen.getByText('1 respuesta. Menos de 5 respuestas: no mostramos cómo se reparten.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('counts only the answers whose option is known', () => {
    render(
      <Distribution
        owner="exercise"
        ownerId="rust-01"
        spread={{ answered: 5, options: [{ option: 1, students: 1 }] }}
        label="Opciones"
      />,
    );
    expect(
      screen.getByText('1 respuesta. Menos de 5 respuestas: no mostramos cómo se reparten.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('shows each option with the text of the content and its share', () => {
    render(
      <ContentTitlesProvider source={() => SOURCE}>
        <Distribution
          owner="exercise"
          ownerId="rust-01"
          spread={{
            answered: 6,
            options: [
              { option: 0, students: 4 },
              { option: 2, students: 2 },
            ],
          }}
          label="Opciones elegidas"
        />
      </ContentTitlesProvider>,
    );
    const items = within(screen.getByRole('list', { name: 'Opciones elegidas' })).getAllByRole(
      'listitem',
    );
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('Devuelve 21 siempre 4 de 6');
    expect(items[1]).toHaveTextContent('Ignora el punto y coma 2 de 6');
    const share = screen.getByRole('meter', { name: 'Devuelve 21 siempre: 4 de 6' });
    expect(share).toHaveAttribute('value', '4');
    expect(share).toHaveAttribute('max', '6');
  });
});

describe('a failure of a view', () => {
  it('shows the message and the wait, and lets retry only after it', async () => {
    const onRetry = vi.fn();
    const failure: ApiFailure = {
      kind: 'response',
      status: 503,
      code: 'stats_timeout',
      message: 'Las estadísticas tardaron demasiado. Probá de nuevo en un rato.',
      fieldErrors: {},
      retryAfterSeconds: 30,
    };
    const { rerender } = render(
      <StatsFailure
        failure={failure}
        lead="No pudimos cargar el resumen."
        waiting
        onRetry={onRetry}
      />,
    );
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('No pudimos cargar el resumen.');
    expect(alert).toHaveTextContent('Podés volver a intentar en 30 segundos.');
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeDisabled();
    rerender(
      <StatsFailure
        failure={failure}
        lead="No pudimos cargar el resumen."
        waiting={false}
        onRetry={onRetry}
      />,
    );
    await userEvent.setup().click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('says when the figures were computed, how often and who counts', () => {
    render(
      <AggregateNotes period={OCTOBER} generatedAt="2026-10-07T15:00:00.000Z" withGranularity />,
    );
    expect(
      screen.getByText('Del 1/10/2026 al 7/10/2026, por día, en la hora de Buenos Aires.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /^Calculado el .+ de octubre de 2026 a las .+\. Las cifras se recalculan cada 10 minutos/,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'En las cifras de uso cuentan los alumnos con la cuenta activa o deshabilitada, no las cuentas de admin ni las que se están borrando.',
      ),
    ).toBeInTheDocument();
  });
});

describe('the form of the period', () => {
  it('fills itself with the period of the answer', () => {
    renderForm(null);
    expect(screen.getByLabelText('Desde')).toHaveValue('2026-10-01');
    expect(screen.getByLabelText('Hasta')).toHaveValue('2026-10-07');
    expect(screen.getByLabelText('Agrupar por')).toHaveValue('day');
  });

  it('stops a period longer than 366 days on «Hasta» and asks nothing', async () => {
    const user = renderForm(null);
    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2025-09-02' } });
    await user.click(screen.getByRole('button', { name: 'Aplicar' }));
    expect(await screen.findByText('El período puede tener hasta 366 días.')).toBeInTheDocument();
    expect(screen.getByLabelText('Hasta')).toHaveFocus();
    expect(screen.getByLabelText('Período elegido')).toHaveTextContent('null');
  });

  it('shares the applied period', async () => {
    const user = renderForm(null);
    fireEvent.change(screen.getByLabelText('Hasta'), { target: { value: '2026-10-31' } });
    await user.selectOptions(screen.getByLabelText('Agrupar por'), 'week');
    await user.click(screen.getByRole('button', { name: 'Aplicar' }));
    expect(screen.getByLabelText('Período elegido')).toHaveTextContent(
      '{"from":"2026-10-01","to":"2026-10-31","granularity":"week"}',
    );
  });

  it('takes a 422 of the server to its field', async () => {
    renderForm({
      kind: 'response',
      status: 422,
      code: 'validation_failed',
      message: 'Hay datos que corregir.',
      fieldErrors: { to: ['El período puede tener hasta 366 días.'] },
      retryAfterSeconds: null,
    });
    expect(await screen.findByText('El período puede tener hasta 366 días.')).toBeInTheDocument();
    expect(screen.getByLabelText('Hasta')).toHaveFocus();
  });

  it('has no grouping where there is no series', () => {
    renderForm(null, false);
    expect(screen.queryByLabelText('Agrupar por')).toBeNull();
  });
});

describe('a chart', () => {
  const SUMMARY = 'En el período hubo 4 intentos; el día con más fue el 2/10, con 3.';
  const STACKED: BarChart = {
    title: 'Intentos por resultado',
    labels: ['1/10', '2/10'],
    series: [
      { label: 'Aprobado', tone: 'passed', values: [1, 2] },
      { label: 'No compiló', tone: 'compile', values: [0, 1] },
    ],
  };

  it('keeps its drawing out of the way of the table, with its legend, its region and its summary', () => {
    render(<SeriesChart chart={STACKED} summary={SUMMARY} />);
    const region = screen.getByRole('region', { name: 'Intentos por resultado' });
    expect(region).toHaveAttribute('tabindex', '0');
    const legend = screen.getByRole('list', { name: 'Leyenda de Intentos por resultado' });
    expect(
      within(legend)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Aprobado', 'No compiló']);
    expect(screen.getByText(SUMMARY)).toBeInTheDocument();
    for (const text of ['1/10', '2/10', '3']) {
      expect(screen.getByText(text).closest('[aria-hidden="true"]')).not.toBeNull();
    }
  });

  it('draws one path per outcome, in the color of its legend', () => {
    const { container } = render(<SeriesChart chart={STACKED} summary={SUMMARY} />);
    const region = screen.getByRole('region', { name: 'Intentos por resultado' });
    const drawn = [...region.querySelectorAll('path')].map((path) => path.getAttribute('class'));
    expect(drawn).toEqual(['usage-tone-passed', 'usage-tone-compile']);
    for (const tone of drawn) {
      expect(container.querySelector(`.usage-swatch.${tone}`)).not.toBeNull();
    }
  });

  it('has no legend for a single series, which the title already names', () => {
    const chart: BarChart = {
      title: 'Alumnos que ejecutaron',
      labels: ['1/10'],
      series: [{ label: 'Alumnos que ejecutaron', tone: 'neutral', values: [3] }],
    };
    render(<SeriesChart chart={chart} summary="En el período ejecutaron 3 alumnos." />);
    expect(screen.queryByRole('list')).toBeNull();
  });
});
