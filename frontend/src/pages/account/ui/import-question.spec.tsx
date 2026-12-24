import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import {
  ProgressSyncContext,
  type ImportQuestion,
  type ImportReport,
  type ProgressSyncState,
  type SyncStatus,
} from '../../../features/progress-sync';
import AccessDialog from '../../../features/sign-in/ui/AccessDialog';
import { stubDialogs } from '../../../features/sign-in/ui/render-access';
import ImportQuestionDialog from './ImportQuestionDialog';
import { fakeProgressSync } from './progress-sync.fixture';

const TITLE = '¿Este progreso es tuyo?';
const OFFER: ImportQuestion = {
  source: 'storage',
  summary: { solvedCount: 9, lastResultAt: '2026-10-04T12:00:00.000Z' },
  stage: 'offer',
};
const CONFIRM: ImportQuestion = { ...OFFER, stage: 'confirm' };
const FROM_FILE: ImportQuestion = { ...CONFIRM, source: 'export' };
const SUMMARY =
  'Este navegador tiene progreso guardado sin cuenta: 9 ejercicios resueltos. La última ejecución fue el 4 de octubre de 2026. Si es tuyo, lo sumamos a tu cuenta. Si no, queda como está.';
const CONFIRM_QUESTION =
  'Antes de sumarlo necesitamos que lo confirmes. Si este progreso es tuyo, lo sumamos a tu cuenta. Si no, queda como está.';
const CONFIRM_FILE_QUESTION =
  'Antes de sumarlo necesitamos que lo confirmes. Si este progreso es tuyo, lo sumamos a tu cuenta. Si no, no se importa.';
const REPORT: ImportReport = {
  written: { exercises: 11, drafts: 0, routeMarks: 4 },
  omitted: [{ path: 'lab.records.rust-02.reviewAt', reason: 'date_out_of_range' }],
  replaced: [],
  conflicts: [{ path: 'lab.records.rust-06.reflection', reason: 'newer_value_kept' }],
};
const IMPORTED = 'Copia importada y combinada con el progreso de tu cuenta.';
const NOT_IMPORTED = 'No se importó la copia.';
const UNREACHABLE = 'No se pudo importar: el taller no responde. Probá de nuevo más tarde.';
const ASKED_AGAIN = 'Te lo volvemos a preguntar la próxima vez que abras el taller.';
const SLOW =
  'Está tardando más de lo habitual. Podés seguir estudiando: te avisamos cuando termine.';
const UNEXPECTED = 'El taller no respondió como esperábamos. Probá de nuevo en un rato.';
const DONE = 'Listo: sumamos este progreso a tu cuenta.';

function deferred() {
  let resolve: () => void = () => undefined;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function renderQuestion(question: ImportQuestion | null, status: SyncStatus | null = 'synced') {
  const fake = fakeProgressSync({ importQuestion: question, status });
  const reloadDocument = vi.fn<() => void>();
  render(
    <ProgressSyncContext value={fake.sync}>
      <ImportQuestionDialog reloadDocument={reloadDocument} />
    </ProgressSyncContext>,
  );
  return { ...fake, reloadDocument, user: userEvent.setup() };
}

const yes = () => screen.getByRole('button', { name: 'Sí, es mío' });
const confirmYes = () => screen.getByRole('button', { name: 'Sí, confirmo que es mío' });
const no = () => screen.getByRole('button', { name: 'No es mío' });

beforeAll(() => {
  stubDialogs();
});

describe('«¿Este progreso es tuyo?»', () => {
  it('shows nothing without the progress client', () => {
    render(<ImportQuestionDialog reloadDocument={vi.fn()} />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('does not ask while the progress engine is still booting', () => {
    const { store } = renderQuestion(OFFER, null);
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => {
      store.setState({ status: 'synced' });
    });
    expect(screen.getByRole('dialog', { name: TITLE })).toBeInTheDocument();
  });

  it('asks with the summary and the two answers, with the focus on the title', () => {
    renderQuestion(OFFER);
    expect(screen.getByRole('dialog', { name: TITLE })).toHaveTextContent(SUMMARY);
    expect(screen.getByRole('dialog', { name: TITLE })).toHaveAccessibleDescription(SUMMARY);
    expect(screen.getByRole('heading', { name: TITLE })).toHaveFocus();
    expect([yes(), no()]).toHaveLength(2);
  });

  it('«No es mío» answers no and closes', async () => {
    const { store, answerImport, user } = renderQuestion(OFFER);
    answerImport.mockImplementation(async () => {
      store.setState({ importQuestion: null });
    });
    await user.click(no());
    expect(answerImport).toHaveBeenCalledWith(false);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('takes the close of the dialog by Esc as «No es mío»', async () => {
    const { store, answerImport } = renderQuestion(OFFER);
    answerImport.mockImplementation(async () => {
      store.setState({ importQuestion: null });
    });
    const dialog = screen.getByRole('dialog', { name: TITLE }) as HTMLDialogElement;
    await act(async () => {
      dialog.close();
    });
    expect(answerImport).toHaveBeenCalledWith(false);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('«Sí, es mío» waits, shows the report and reloads on «Entendido»', async () => {
    const { store, answerImport, reloadDocument, user } = renderQuestion(OFFER);
    const server = deferred();
    answerImport.mockImplementation(async () => {
      await server.promise;
      store.setState({ importQuestion: null, lastImport: REPORT, importNotice: IMPORTED });
    });
    await user.click(yes());
    expect(screen.getByRole('status')).toHaveTextContent('Sumando tu progreso…');
    expect(screen.getByRole('status')).toHaveFocus();
    await act(async () => {
      server.resolve();
    });
    await screen.findByText(DONE);
    const report = screen.getByRole('status');
    expect(report).toHaveTextContent('Guardamos 11 ejercicios y 4 marcas del recorrido.');
    expect(report).toHaveTextContent('No se guardaron estos datos:');
    expect(report).toHaveTextContent('lab.records.rust-02.reviewAt: la fecha está fuera de rango');
    expect(report).toHaveTextContent(
      'lab.records.rust-06.reflection: tu cuenta tenía un valor más nuevo',
    );
    expect(report).not.toHaveTextContent('Estos textos tenían caracteres');
    expect(report).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Entendido' }));
    expect(reloadDocument).toHaveBeenCalledOnce();
  });

  it('does not say the account had it all when everything was kept or left out', async () => {
    const { store, answerImport, user } = renderQuestion(OFFER);
    answerImport.mockImplementation(async () => {
      const lastImport = { ...REPORT, written: { exercises: 0 } };
      store.setState({ importQuestion: null, lastImport });
    });
    await user.click(yes());
    expect(await screen.findByRole('status')).toHaveTextContent('No hubo nada nuevo para guardar.');
    expect(screen.getByRole('status')).not.toHaveTextContent('Tu cuenta ya tenía todo');
  });

  it('lists each kind of entry under its own heading', async () => {
    const { store, answerImport, user } = renderQuestion(OFFER);
    answerImport.mockImplementation(async () => {
      const lastImport: ImportReport = {
        ...REPORT,
        replaced: [{ path: 'route.notes.go.next', reason: 'replacement_character' }],
      };
      store.setState({ importQuestion: null, lastImport });
    });
    await user.click(yes());
    const under = (heading: string) => screen.getByText(heading).parentElement;
    expect(await screen.findByText(DONE)).toBeVisible();
    expect(under('No se guardaron estos datos:')).toHaveTextContent(/reviewAt/);
    expect(under('No se guardaron estos datos:')).not.toHaveTextContent(/reflection|go\.next/);
    expect(
      under('Estos textos tenían caracteres que no se podían leer, y los reemplazamos:'),
    ).toHaveTextContent('route.notes.go.next: tenía caracteres que no se podían leer');
    expect(
      under('En estos datos, tu cuenta ya tenía algo más nuevo, y lo conservamos:'),
    ).toHaveTextContent(/reflection/);
  });

  // The client may fail after sending: its question stays open unless the screen closes it.
  it.each([
    { said: 'that something unexpected happened', wrote: {}, region: 'alert', text: UNEXPECTED },
    {
      said: 'the report it already had',
      wrote: { lastImport: REPORT },
      region: 'status',
      text: DONE,
    },
  ])('says $said when the answer throws', async ({ wrote, region, text }) => {
    const { store, answerImport, user } = renderQuestion(OFFER);
    answerImport.mockImplementation(async (accepted) => {
      if (!accepted) {
        store.setState({ importQuestion: null });
        return;
      }
      store.setState(wrote);
      throw new Error('boom');
    });
    await user.click(yes());
    expect(await screen.findByRole(region)).toHaveTextContent(text);
    expect(screen.queryByRole('button', { name: 'Sí, es mío' })).toBeNull();
  });

  it.each([
    { over: 'the report', end: { lastImport: REPORT }, reloads: 1 },
    { over: 'the notice of a failure', end: { importNotice: UNREACHABLE }, reloads: 0 },
  ])('takes Esc over $over as «Entendido»', async ({ end, reloads }) => {
    const { store, answerImport, reloadDocument, user } = renderQuestion(OFFER);
    answerImport.mockImplementation(async () => {
      store.setState({ importQuestion: null, ...end });
    });
    await user.click(yes());
    await screen.findByRole('button', { name: 'Entendido' });
    const dialog = screen.getByRole('dialog', { name: TITLE }) as HTMLDialogElement;
    await act(async () => {
      dialog.close();
    });
    expect(reloadDocument).toHaveBeenCalledTimes(reloads);
    expect(document.querySelector('dialog') === null).toBe(reloads === 0);
  });

  // The sign-in below keeps every Escape for itself unless the dialog on top takes it first.
  it('closes by Esc with the sign-in open underneath', async () => {
    const fake = fakeProgressSync();
    fake.answerImport.mockImplementation(async () => {
      fake.store.setState({ importQuestion: null });
    });
    render(
      <ProgressSyncContext value={fake.sync}>
        <AccessDialog>Ingreso</AccessDialog>
        <ImportQuestionDialog reloadDocument={vi.fn()} />
      </ProgressSyncContext>,
    );
    act(() => fake.store.setState({ importQuestion: OFFER }));
    await userEvent.setup().keyboard('{Escape}');
    expect(fake.answerImport).toHaveBeenCalledExactlyOnceWith(false);
    expect(screen.queryByRole('dialog', { name: TITLE })).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Ingresá al taller' })).toBeVisible();
  });

  it('a second click on «Sí, es mío» while the import runs sends nothing more', async () => {
    const { answerImport, user } = renderQuestion(OFFER);
    answerImport.mockImplementation(() => new Promise<void>(() => undefined));
    const button = yes();
    await user.click(button);
    fireEvent.click(button);
    expect(answerImport).toHaveBeenCalledOnce();
    expect(screen.queryByRole('button', { name: 'Sí, es mío' })).toBeNull();
  });

  const closeByEsc = async (): Promise<void> => {
    const dialog = screen.getByRole('dialog', { name: TITLE }) as HTMLDialogElement;
    await act(async () => {
      dialog.close();
    });
  };

  function heldImport(fake: ReturnType<typeof renderQuestion>, end: Partial<ProgressSyncState>) {
    const server = deferred();
    fake.answerImport.mockImplementation(async () => {
      await server.promise;
      fake.store.setState({ importQuestion: null, ...end });
    });
    return () => act(async () => server.resolve());
  }

  async function leftWaiting(end: Partial<ProgressSyncState>) {
    const editor = document.body.appendChild(document.createElement('textarea'));
    const fake = renderQuestion(OFFER);
    const answer = heldImport(fake, end);
    await fake.user.click(yes());
    await closeByEsc();
    editor.focus();
    return { ...fake, answer, editor };
  }

  it.each([
    { result: 'the report', end: { lastImport: REPORT }, text: DONE },
    { result: 'a failure', end: { importNotice: UNREACHABLE }, text: UNREACHABLE },
  ])('brings $result back without taking the focus or the page', async ({ end, text }) => {
    const { answer, editor, answerImport } = await leftWaiting(end);
    expect(document.querySelector('dialog')).toBeNull();
    const showModal = vi.spyOn(HTMLDialogElement.prototype, 'showModal');
    await answer();
    expect(screen.getByRole('status')).toHaveTextContent(text);
    expect(screen.getByRole('dialog', { name: TITLE })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(showModal).not.toHaveBeenCalled();
    expect(editor).toHaveFocus();
    expect(answerImport).toHaveBeenCalledOnce();
    showModal.mockRestore();
    editor.remove();
  });

  it('only closes on «Entendido» when the report came back that way', async () => {
    const { answer, editor, reloadDocument, user } = await leftWaiting({ lastImport: REPORT });
    await answer();
    await user.click(screen.getByRole('button', { name: 'Entendido' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(reloadDocument).not.toHaveBeenCalled();
    expect(editor).toHaveFocus();
    editor.remove();
  });

  it('leaves the focus where the person is when that report is closed', async () => {
    const { answer, editor } = await leftWaiting({ lastImport: REPORT });
    await answer();
    const notes = document.body.appendChild(document.createElement('textarea'));
    notes.focus();
    // A click that does not focus the button, as in Safari.
    fireEvent.click(screen.getByRole('button', { name: 'Entendido' }));
    expect(notes).toHaveFocus();
    notes.remove();
    editor.remove();
  });

  it('stays closed while the client still asks for news after that report', async () => {
    const { store, answerImport, user } = renderQuestion(OFFER);
    answerImport.mockImplementation(async () => {
      await new Promise<void>(() => undefined);
    });
    await user.click(yes());
    await closeByEsc();
    act(() => store.setState({ lastImport: REPORT }));
    await user.click(screen.getByRole('button', { name: 'Entendido' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('offers to keep studying once the import takes 8 seconds', async () => {
    vi.useFakeTimers();
    try {
      const fake = renderQuestion(OFFER);
      const answer = heldImport(fake, { lastImport: REPORT });
      await act(async () => {
        fireEvent.click(yes());
      });
      await act(async () => vi.advanceTimersByTime(7_999));
      expect(screen.queryByRole('button', { name: 'Seguir estudiando' })).toBeNull();
      expect(screen.getByRole('status')).not.toHaveTextContent(SLOW);
      await act(async () => vi.advanceTimersByTime(1));
      expect(screen.getByRole('status')).toHaveTextContent(SLOW);
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Seguir estudiando' }));
      });
      expect(screen.queryByRole('dialog')).toBeNull();
      const showModal = vi.spyOn(HTMLDialogElement.prototype, 'showModal');
      await answer();
      expect(screen.getByRole('status')).toHaveTextContent(DONE);
      expect(showModal).not.toHaveBeenCalled();
      showModal.mockRestore();
    } finally {
      vi.useRealTimers();
    }
  });

  it('shows the report without waiting for what the client asks after importing', async () => {
    const { store, answerImport, user } = renderQuestion(OFFER);
    answerImport.mockImplementation(async () => {
      store.setState({ lastImport: REPORT });
      await new Promise<void>(() => undefined);
    });
    await user.click(yes());
    expect(await screen.findByRole('status')).toHaveTextContent(DONE);
    expect(screen.getByRole('button', { name: 'Entendido' })).toBeVisible();
  });

  it('asks to confirm even after leaving the wait, and waits on screen after the yes', async () => {
    const { store, answerImport, user } = renderQuestion(OFFER);
    const server = deferred();
    answerImport.mockImplementationOnce(async () => {
      await server.promise;
      store.setState({ importQuestion: CONFIRM });
      await new Promise<void>(() => undefined);
    });
    answerImport.mockImplementationOnce(async () => {
      store.setState({ importQuestion: null });
    });
    await user.click(yes());
    await closeByEsc();
    await act(async () => server.resolve());
    await user.click(confirmYes());
    expect(screen.getByRole('status')).toHaveTextContent('Sumando tu progreso…');
  });

  it('asks again without the reason when the server wants a confirmation, and sends the second yes', async () => {
    const { store, answerImport, user } = renderQuestion(OFFER);
    const server = deferred();
    answerImport.mockImplementationOnce(async () => {
      store.setState({ importQuestion: CONFIRM });
      await server.promise;
      store.setState({ importQuestion: null, lastImport: REPORT, importNotice: IMPORTED });
    });
    answerImport.mockImplementationOnce(async () => {
      store.setState({ importQuestion: null });
      server.resolve();
    });
    await user.click(yes());
    const title = screen.getByRole('heading', { name: TITLE });
    expect(await screen.findByRole('button', { name: 'Sí, confirmo que es mío' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Sí, es mío' })).toBeNull();
    expect(title).toHaveFocus();
    expect(title).toHaveAccessibleDescription(CONFIRM_QUESTION);
    expect(screen.getByRole('dialog', { name: TITLE })).not.toHaveTextContent(SUMMARY);
    await user.click(confirmYes());
    expect(await screen.findByText(DONE)).toBeInTheDocument();
    expect(answerImport.mock.calls).toEqual([[true], [true]]);
  });

  it('closes without a notice when the second answer is no', async () => {
    const { store, answerImport, user } = renderQuestion(OFFER);
    const server = deferred();
    answerImport.mockImplementationOnce(async () => {
      store.setState({ importQuestion: CONFIRM });
      await server.promise;
      store.setState({ importQuestion: null, importNotice: NOT_IMPORTED });
    });
    answerImport.mockImplementationOnce(async () => {
      store.setState({ importQuestion: null });
      server.resolve();
    });
    await user.click(yes());
    await user.click(await screen.findByRole('button', { name: 'No es mío' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.queryByRole('alert')).toBeNull();
    expect(answerImport.mock.calls).toEqual([[true], [false]]);
  });

  it('shows the notice of the client and that it asks again next time when the import fails', async () => {
    const { store, answerImport, reloadDocument, user } = renderQuestion(OFFER);
    answerImport.mockImplementation(async () => {
      store.setState({ importQuestion: null, importNotice: UNREACHABLE });
    });
    await user.click(yes());
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(UNREACHABLE);
    expect(alert).toHaveTextContent(ASKED_AGAIN);
    expect(alert).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Entendido' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(reloadDocument).not.toHaveBeenCalled();
  });

  it('asks about the copy chosen in Método and leaves the result to Método', async () => {
    const { store, answerImport, user } = renderQuestion(FROM_FILE);
    answerImport.mockImplementation(async () => {
      store.setState({ importQuestion: null, busy: 'import' });
    });
    expect(screen.getByRole('dialog', { name: TITLE })).toHaveTextContent(CONFIRM_FILE_QUESTION);
    await user.click(confirmYes());
    expect(answerImport).toHaveBeenCalledWith(true);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('gives the focus back to what had it when the dialog closes', async () => {
    const opener = document.body.appendChild(document.createElement('button'));
    opener.focus();
    const { store, answerImport, user } = renderQuestion(OFFER);
    answerImport.mockImplementation(async () => {
      store.setState({ importQuestion: null });
    });
    await user.click(no());
    expect(opener).toHaveFocus();
    opener.remove();
  });

  it('closes as soon as the second answer is no, without going back to the wait', async () => {
    const { store, answerImport, user } = renderQuestion(OFFER);
    answerImport.mockImplementationOnce(async () => {
      store.setState({ importQuestion: CONFIRM });
      await new Promise<void>(() => undefined);
    });
    answerImport.mockImplementationOnce(async () => {
      store.setState({ importQuestion: null });
    });
    await user.click(yes());
    await user.click(await screen.findByRole('button', { name: 'No es mío' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
  });
});
