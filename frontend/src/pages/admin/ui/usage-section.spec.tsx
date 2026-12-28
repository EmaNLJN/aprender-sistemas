import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FakeReply } from '../../../shared/api/http/fake-fetch';
import { pageBody } from '../model/admin.factory';
import type { TitleSource } from '../model/content-titles';
import {
  curriculumFactory,
  exerciseFactory,
  overviewFactory,
  statsBody,
} from '../model/usage.factory';
import AdminPage from './AdminPage';
import { ContentTitlesProvider } from './content-titles-context';
import { renderWithFetch, signInAs, stubDialogs } from './render-admin';
import { deferred, routeFetch, type RoutedReply } from './usage-fetch';

const USERS = '/api/admin/users';
const OVERVIEW = '/api/admin/stats/overview';
const EXERCISES = '/api/admin/stats/exercises';
const OVERVIEW_BODY = statsBody(overviewFactory.build());
const CURRICULUM_BODY = statsBody(
  curriculumFactory.build({ exercises: [exerciseFactory.build()] }),
);
const SOURCE: TitleSource = {
  essentials: {},
  lab: {
    rust: [
      {
        id: 'rust-01',
        title: 'La energía del reactor',
        tests: [],
        prediction: { options: [] },
      },
    ],
  },
  quests: {},
  cores: {},
  campaign: {},
  workshops: {},
  guide: { resources: [], tracks: {} },
};

function renderPage(
  overview: readonly RoutedReply[],
  withTitles = false,
  exercises: RoutedReply = { status: 200, json: CURRICULUM_BODY },
) {
  const routed = routeFetch({
    [USERS]: [{ status: 200, json: pageBody([]) }],
    [OVERVIEW]: overview,
    [EXERCISES]: [exercises],
  });
  const page = <AdminPage initialSection="accounts" onClose={vi.fn()} />;
  const user = renderWithFetch(
    withTitles ? <ContentTitlesProvider source={() => SOURCE}>{page}</ContentTitlesProvider> : page,
    routed.fetch,
  );
  return { user, routed };
}

function sections() {
  return screen.getByRole('group', { name: 'Secciones de la administración' });
}

function views() {
  return screen.getByRole('group', { name: 'Vistas de Uso del taller' });
}

beforeAll(stubDialogs);
beforeEach(() => {
  signInAs();
});

describe('«Uso del taller» in the administration', () => {
  it('comes after «Invitaciones» and opens on «Resumen» with one request', async () => {
    const { user, routed } = renderPage([{ status: 200, json: OVERVIEW_BODY }]);
    expect(
      within(sections())
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Cuentas', 'Invitaciones', 'Uso del taller']);
    await user.click(within(sections()).getByRole('button', { name: 'Uso del taller' }));
    expect(within(sections()).getByRole('button', { name: 'Uso del taller' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    const viewLabels = within(views())
      .getAllByRole('button')
      .map((button) => button.textContent);
    expect(viewLabels.slice(0, 2)).toEqual(['Resumen', 'Ejercicios']);
    expect(viewLabels.at(-1)).toBe('Ejecuciones');
    expect(within(views()).getByRole('button', { name: 'Resumen' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(await screen.findByRole('heading', { name: 'En el período' })).toBeInTheDocument();
    expect(routed.callsTo(OVERVIEW)).toHaveLength(1);
  });

  it('cancels the request of the view it leaves and draws nothing from it', async () => {
    const pending = deferred<FakeReply>();
    const { user, routed } = renderPage([pending.promise]);
    await user.click(within(sections()).getByRole('button', { name: 'Uso del taller' }));
    within(views()).getByRole('button', { name: 'Resumen' }).focus();
    await user.keyboard('{Tab}');
    const exercises = within(views()).getByRole('button', { name: 'Ejercicios' });
    expect(exercises).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(exercises).toHaveAttribute('aria-pressed', 'true');
    expect(exercises).toHaveFocus();
    expect(routed.callsTo(OVERVIEW)[0]?.signal?.aborted).toBe(true);
    pending.resolve({ status: 200, json: OVERVIEW_BODY });
    expect(await screen.findByRole('table', { name: 'Ejercicios' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'En el período' })).toBeNull();
  });

  it('keeps the chosen period across views and sections while the page lives', async () => {
    const { user, routed } = renderPage([{ status: 200, json: OVERVIEW_BODY }]);
    await user.click(within(sections()).getByRole('button', { name: 'Uso del taller' }));
    await screen.findByRole('heading', { name: 'En el período' });
    fireEvent.change(screen.getByLabelText('Hasta'), { target: { value: '2026-10-05' } });
    await user.click(screen.getByRole('button', { name: 'Aplicar' }));
    await vi.waitFor(() => expect(routed.callsTo(OVERVIEW)).toHaveLength(2));
    const chosen = { from: '2026-10-01', to: '2026-10-05', granularity: 'day' };
    await user.click(within(views()).getByRole('button', { name: 'Ejercicios' }));
    await vi.waitFor(() => expect(routed.callsTo(EXERCISES)).toHaveLength(1));
    expect(routed.callsTo(EXERCISES)[0]?.query).toEqual(chosen);
    await user.click(within(sections()).getByRole('button', { name: 'Cuentas' }));
    await user.click(within(sections()).getByRole('button', { name: 'Uso del taller' }));
    await vi.waitFor(() => expect(routed.callsTo(OVERVIEW)).toHaveLength(3));
    expect(routed.callsTo(OVERVIEW)[2]?.query).toEqual(chosen);
  });

  it('keeps the chosen dates in the form of a view that could not load', async () => {
    const failed = { status: 500, json: { message: 'Algo salió mal.', code: 'server_error' } };
    const { user, routed } = renderPage([{ status: 200, json: OVERVIEW_BODY }], false, failed);
    await user.click(within(sections()).getByRole('button', { name: 'Uso del taller' }));
    await screen.findByRole('heading', { name: 'En el período' });
    await waitFor(() => expect(screen.getByLabelText('Desde')).toHaveValue('2026-10-01'));
    fireEvent.change(screen.getByLabelText('Hasta'), { target: { value: '2026-10-05' } });
    await user.click(screen.getByRole('button', { name: 'Aplicar' }));
    await vi.waitFor(() => expect(routed.callsTo(OVERVIEW)).toHaveLength(2));
    await user.click(within(views()).getByRole('button', { name: 'Ejercicios' }));
    await screen.findByRole('alert');
    expect(screen.getByLabelText('Desde')).toHaveValue('2026-10-01');
    expect(screen.getByLabelText('Hasta')).toHaveValue('2026-10-05');
  });

  it('names the exercises with the titles that the container provides', async () => {
    const { user } = renderPage([{ status: 200, json: OVERVIEW_BODY }], true);
    await user.click(within(sections()).getByRole('button', { name: 'Uso del taller' }));
    await user.click(within(views()).getByRole('button', { name: 'Ejercicios' }));
    const table = await screen.findByRole('table', { name: 'Ejercicios' });
    expect(within(table).getByRole('rowheader')).toHaveTextContent(
      'La energía del reactor (rust-01)',
    );
  });
});
