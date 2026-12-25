import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { downloadJsonFile } from '../../../shared/lib/download-file';
import type { ProgressSyncState } from '../model/types';
import SyncNoticeStrip from './SyncNoticeStrip';
import { COPY_FILE, fakeSync } from './sync-surfaces.fixture';

vi.mock('../../../shared/lib/download-file', () => ({ downloadJsonFile: vi.fn() }));

const EXPIRED =
  'Tu sesión venció. Tus cambios quedan en este navegador y llegan a tu cuenta cuando vuelvas a ingresar.';
const EXPIRED_IN_MEMORY =
  'Tu sesión venció. Tus cambios viven sólo en esta pestaña: ingresá antes de cerrarla.';
const EXPIRED_WITH_ALL_SENT = 'Tu sesión venció. Ingresá para que lo que hagas llegue a tu cuenta.';
const OUTDATED = 'Esta pestaña quedó vieja. Recargá la página para seguir sincronizando.';

beforeEach(() => vi.mocked(downloadJsonFile).mockClear());
afterEach(() => vi.restoreAllMocks());

function blockTabStorage(): void {
  vi.spyOn(window, 'sessionStorage', 'get').mockImplementation(() => {
    throw new DOMException('Storage is blocked', 'SecurityError');
  });
}

function renderStrip(initial: Partial<ProgressSyncState> = {}) {
  const sync = fakeSync(initial);
  const signIn = vi.fn();
  const reload = vi.fn();
  const view = render(
    <>
      <button type="button">Seguir estudiando</button>
      <div data-testid="strip">
        <SyncNoticeStrip sync={sync.asSync} onSignIn={signIn} reloadDocument={reload} />
      </div>
    </>,
  );
  const strip = view.getByTestId('strip');
  const texts = () => [...strip.querySelectorAll('.sync-notice p')].map((p) => p.textContent);
  const report = (state: Partial<ProgressSyncState>): void => {
    act(() => sync.state.setState(state));
  };
  return { sync, signIn, reload, strip, texts, report, user: userEvent.setup() };
}

const button = (name: string) => screen.getByRole('button', { name });
const buttonsIn = (strip: HTMLElement) =>
  [...strip.querySelectorAll('button')].map((item) => item.textContent);

describe('the strip of notices', () => {
  it('is empty while nothing asks for the student', () => {
    const { strip, report } = renderStrip();
    report({ status: 'offline' });
    expect(strip).toBeEmptyDOMElement();
  });

  it('shows a notice once, without a live role of its own and without moving the focus', () => {
    const { strip, texts, report } = renderStrip();
    button('Seguir estudiando').focus();
    report({ status: 'signed-out' });
    const paragraph = strip.querySelector('p');
    report({ status: 'signed-out', unsentCount: 2 });
    expect(texts()).toEqual([EXPIRED]);
    expect(strip.querySelector('p')).toBe(paragraph);
    expect(button('Seguir estudiando')).toHaveFocus();
    expect(screen.queryAllByRole('alert')).toEqual([]);
    expect(screen.queryAllByRole('status')).toEqual([]);
    report({ status: 'synced' });
    expect(strip).toBeEmptyDOMElement();
  });

  it.each(['shared', 'blocked'] as const)(
    'says the changes of a %s document live only in the tab',
    (mode) => {
      const { texts } = renderStrip({ status: 'signed-out', mode, unsentCount: 1 });
      expect(texts()).toEqual([EXPIRED_IN_MEMORY]);
    },
  );

  it.each(['shared', 'blocked'] as const)(
    'speaks of no changes in a %s document that sent them all',
    (mode) => {
      const { texts, report } = renderStrip({ status: 'signed-out', mode });
      expect(texts()).toEqual([EXPIRED_WITH_ALL_SENT]);
      report({ unsentCount: 2 });
      expect(texts()).toEqual([EXPIRED_IN_MEMORY]);
    },
  );

  it('asks to sign in only when told to', async () => {
    const { signIn, user } = renderStrip({ status: 'signed-out' });
    expect(signIn).not.toHaveBeenCalled();
    await user.click(button('Ingresar'));
    expect(signIn).toHaveBeenCalledOnce();
  });

  it('offers a reload to a stale tab, and nothing else while the tab keeps the changes', async () => {
    const { strip, texts, reload, user } = renderStrip({
      status: 'outdated',
      mode: 'shared',
      lostOnUnload: 2,
    });
    expect(texts()).toEqual([OUTDATED]);
    expect(buttonsIn(strip)).toEqual(['Recargar']);
    await user.click(button('Recargar'));
    expect(reload).toHaveBeenCalledOnce();
  });

  it.each([
    [2, 'Al recargar se pierden 2 cambios que no se enviaron.'],
    [1, 'Al recargar se pierde 1 cambio que no se envió.'],
  ])('says what a tab that cannot keep %s changes loses, and offers them', async (lost, loss) => {
    blockTabStorage();
    const { strip, texts, reload, user } = renderStrip({
      status: 'outdated',
      mode: 'blocked',
      lostOnUnload: lost,
    });
    expect(texts()).toEqual([`${OUTDATED} ${loss}`]);
    expect(buttonsIn(strip)).toEqual(['Descargar lo que no se envió', 'Recargar']);
    await user.click(button('Descargar lo que no se envió'));
    expect(downloadJsonFile).toHaveBeenCalledWith(COPY_FILE);
    expect(reload).not.toHaveBeenCalled();
  });

  it('has no loss to tell when such a tab has nothing waiting', () => {
    blockTabStorage();
    const { strip, texts } = renderStrip({ status: 'outdated', mode: 'blocked' });
    expect(texts()).toEqual([OUTDATED]);
    expect(buttonsIn(strip)).toEqual(['Recargar']);
  });

  it.each([
    [
      1,
      '1 cambio no se pudo guardar en tu cuenta. Por ahora sigue en este navegador, pero puede perderse. Si se repite, avisale a quien administra el taller.',
    ],
    [
      3,
      '3 cambios no se pudieron guardar en tu cuenta. Por ahora siguen en este navegador, pero pueden perderse. Si se repite, avisale a quien administra el taller.',
    ],
  ])('counts %s refused changes in one notice, until «Entendido»', async (count, text) => {
    const { sync, strip, texts, user } = renderStrip({ rejectedCount: count });
    expect(texts()).toEqual([text]);
    await user.click(button('Entendido'));
    expect(sync.acknowledgeRejected).toHaveBeenCalledOnce();
    expect(strip).toBeEmptyDOMElement();
  });

  it.each([
    [
      'shared',
      1,
      '1 cambio no se pudo guardar en tu cuenta. Por ahora sigue en esta pestaña, pero puede perderse. Si se repite, avisale a quien administra el taller.',
    ],
    [
      'blocked',
      3,
      '3 cambios no se pudieron guardar en tu cuenta. Por ahora siguen en esta pestaña, pero pueden perderse. Si se repite, avisale a quien administra el taller.',
    ],
  ] as const)('says where a %s document keeps what was refused', (mode, rejectedCount, text) => {
    const { texts } = renderStrip({ mode, rejectedCount });
    expect(texts()).toEqual([text]);
  });

  it('counts only the refusals not yet acknowledged', () => {
    const { texts } = renderStrip({ rejectedCount: 4, acknowledgedRejections: 3 });
    expect(texts()).toEqual([expect.stringMatching(/^1 cambio no se pudo guardar/)]);
  });

  it.each([
    [150_000, '3 minutos adelantado'],
    [-300_000, '5 minutos atrasado'],
  ])('says how far off a clock of %s ms is', (clockSkewMs, how) => {
    const { texts } = renderStrip({ clockSkewMs });
    expect(texts()).toEqual([
      `El reloj de este dispositivo está ${how}. Tus cambios se guardan igual, pero pueden perder contra los de otro dispositivo. Corregí la fecha y la hora del dispositivo.`,
    ]);
  });

  it('keeps an understood clock warning away for as long as the document lasts', async () => {
    const { strip, report, user } = renderStrip({ clockSkewMs: 150_000 });
    await user.click(button('Entendido'));
    report({ clockSkewMs: 60_000 });
    report({ clockSkewMs: -300_000 });
    expect(strip).toBeEmptyDOMElement();
  });

  it('keeps every active notice in its order, reachable with the keyboard', async () => {
    const { sync, texts, user } = renderStrip({
      status: 'signed-out',
      rejectedCount: 1,
      clockSkewMs: 150_000,
      epochChange: { resetAt: null, ownReset: false, copy: null },
    });
    expect(texts().map((text) => text?.slice(0, 12))).toEqual([
      'Tu sesión ve',
      'Tu progreso ',
      '1 cambio no ',
      'El reloj de ',
    ]);
    button('Ingresar').focus();
    await user.tab();
    await user.keyboard('{Enter}');
    expect(sync.dismissEpochChange).toHaveBeenCalledOnce();
  });
});
