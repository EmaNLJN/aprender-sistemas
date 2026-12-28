import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createRouteStore } from '../../../entities/guide';
import { downloadJsonFile } from '../../../shared/lib/download-file';
import { guide, methodOpener, stubDialogElement } from './render-method';

const openMethod = methodOpener(createRouteStore);
stubDialogElement();

vi.mock('../../../shared/lib/download-file', () => ({ downloadJsonFile: vi.fn() }));

const ROUTE_KEY = 'taller-learning-v1';

const SAVED = 'Guardado. Tu próxima sesión ya tiene un punto de partida.';
const AUTOMATIC = 'Tus notas se guardan automáticamente en este navegador.';
const RESET_DONE = 'Progreso reiniciado. Un nuevo comienzo.';
const NOTE_WITH_HTML = '<img src=x onerror=alert(1)>';

function storedRoute(overrides: Record<string, unknown> = {}): Record<string, string> {
  return {
    [ROUTE_KEY]: JSON.stringify({
      version: 1,
      language: 'go',
      completed: [],
      milestones: [],
      favorites: [],
      quizAnswers: {},
      notes: { rust: { learned: '', next: '' }, go: { learned: '', next: '' } },
      minutes: 45,
      ...overrides,
    }),
  };
}

beforeEach(() => {
  vi.mocked(downloadJsonFile).mockClear();
});

describe('the import explanation', () => {
  it('says that what was written last stays, as the server merges it', () => {
    openMethod(storedRoute());
    expect(screen.getByText(/^Importar suma la copia a tu cuenta\./)).toHaveTextContent(
      'Importar suma la copia a tu cuenta. Si ya escribiste algo más nuevo en una nota o una respuesta, queda lo tuyo. El temporizador no forma parte del respaldo.',
    );
  });
});

describe('the session plan', () => {
  it('splits the 25 minutes into three named blocks', () => {
    openMethod();
    const plan = screen.getByRole('heading', { name: 'Una sesión de 25 minutos' })
      .parentElement as HTMLElement;
    const blocks = within(plan).getAllByRole('listitem');
    expect(blocks.map((block) => within(block).getByRole('heading').textContent)).toEqual([
      'Recordá sin mirar',
      'Escribí, ejecutá, probá',
      'Dejá un hilo para volver',
    ]);
    expect(blocks.map((block) => block.firstElementChild?.textContent)).toEqual([
      '3 min',
      '17 min',
      '5 min',
    ]);
  });
});

describe('the journal', () => {
  it('shows the notes of the active language and writes once per keystroke', async () => {
    const user = userEvent.setup();
    const rig = openMethod(
      storedRoute({
        notes: { rust: { learned: 'de Rust', next: '' }, go: { learned: '', next: '' } },
      }),
    );
    expect(screen.getByRole('heading', { name: 'Tu cuaderno de Go' })).toBeInTheDocument();
    expect(screen.getByText(AUTOMATIC)).toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: 'La próxima vez voy a…' }), 'abc');
    expect(rig.events).toEqual([`save ${ROUTE_KEY}`, `save ${ROUTE_KEY}`, `save ${ROUTE_KEY}`]);
    expect(rig.store.getProgress().notes).toEqual({
      rust: { learned: 'de Rust', next: '' },
      go: { learned: '', next: 'abc' },
    });
    expect(screen.getByText(SAVED)).toBeInTheDocument();
    expect(document.getElementById('tutor-prompt')).toHaveTextContent(
      /Tengo 45 minutos\..*Mi próximo paso: abc$/s,
    );
  });

  it('says that it could not save when the storage stops writing', async () => {
    const user = userEvent.setup();
    const rig = openMethod(storedRoute());
    rig.storage.failWrites = true;
    await user.type(
      screen.getByRole('textbox', { name: 'Lo que entendí / lo que todavía me cuesta' }),
      'a',
    );
    expect(
      screen.getByText('No se pudo guardar. Exportá tu avance al terminar.'),
    ).toBeInTheDocument();
  });

  it('Review Focus 1: shows what another tab saved between two keystrokes and keeps what was typed', async () => {
    const user = userEvent.setup();
    const rig = openMethod(storedRoute());
    const learned = screen.getByRole('textbox', {
      name: 'Lo que entendí / lo que todavía me cuesta',
    });
    await user.type(learned, 'a');
    const otherTab = JSON.parse(rig.storage.items.get(ROUTE_KEY) ?? 'null') as {
      notes: { go: { next: string } };
    };
    otherTab.notes.go.next = 'de otra pestaña';
    rig.storage.items.set(ROUTE_KEY, JSON.stringify(otherTab));
    await user.type(learned, 'b');
    expect(learned).toHaveValue('ab');
    expect(screen.getByRole('textbox', { name: 'La próxima vez voy a…' })).toHaveValue(
      'de otra pestaña',
    );
    expect(rig.events.filter((event) => event.startsWith('save'))).toHaveLength(2);
  });

  it('shows a note with HTML as text', () => {
    openMethod(
      storedRoute({
        notes: {
          rust: { learned: '', next: '' },
          go: { learned: NOTE_WITH_HTML, next: NOTE_WITH_HTML },
        },
      }),
    );
    expect(
      screen.getByRole('textbox', { name: 'Lo que entendí / lo que todavía me cuesta' }),
    ).toHaveValue(NOTE_WITH_HTML);
    expect(document.getElementById('tutor-prompt')).toHaveTextContent(
      `Mi próximo paso: ${NOTE_WITH_HTML}`,
    );
    expect(document.querySelector('img')).toBeNull();
  });
});

describe('copying the prompt', () => {
  function stubClipboard(writeText: () => Promise<void>, copyCommand: () => boolean): void {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    Object.defineProperty(document, 'execCommand', { configurable: true, value: copyCommand });
  }

  it('uses the clipboard first', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn(async () => undefined);
    stubClipboard(writeText, () => false);
    const rig = openMethod();
    await user.click(screen.getByRole('button', { name: 'Copiar pedido para mi tutor' }));
    expect(writeText).toHaveBeenCalledWith(document.getElementById('tutor-prompt')?.textContent);
    expect(rig.events).toEqual(['notify Pedido copiado. Pegalo en tu asistente.']);
  });

  it('falls back to the copy command with an off-screen field it removes', async () => {
    const user = userEvent.setup();
    stubClipboard(
      () => Promise.reject(new Error('denied')),
      () => true,
    );
    const rig = openMethod();
    await user.click(screen.getByRole('button', { name: 'Copiar pedido para mi tutor' }));
    expect(rig.events).toEqual(['notify Pedido copiado.']);
    expect(document.body.querySelectorAll('body > textarea')).toHaveLength(0);
  });

  it('selects the prompt when both fail', async () => {
    const user = userEvent.setup();
    stubClipboard(
      () => Promise.reject(new Error('denied')),
      () => false,
    );
    const rig = openMethod();
    await user.click(screen.getByRole('button', { name: 'Copiar pedido para mi tutor' }));
    expect(rig.events).toEqual(['notify Texto seleccionado. Usá Copiar en tu navegador.']);
    expect(document.getSelection()?.toString()).toBe(
      document.getElementById('tutor-prompt')?.textContent,
    );
  });
});

describe('the sources and the backups', () => {
  it('lists every source as a link to another tab with its note', () => {
    openMethod();
    const list = screen.getByRole('heading', { name: 'Las fuentes, a mano' })
      .parentElement as HTMLElement;
    const links = within(list).getAllByRole('link');
    expect(links).toHaveLength(guide.sources.length);
    expect(links[0]).toHaveAttribute('href', guide.sources[0]?.url);
    expect(links[0]).toHaveAttribute('target', '_blank');
    expect(links[0]).toHaveAttribute('rel', 'noopener noreferrer');
    expect(links[0]).toHaveTextContent(guide.sources[0]?.title ?? '');
  });

  it('hides the backups panel without slots', () => {
    openMethod();
    expect(screen.queryByRole('heading', { name: 'Respaldos de seguridad' })).toBeNull();
  });

  it('lists each slot with its area, key and size, and downloads the text it reads again', async () => {
    const user = userEvent.setup();
    const rig = openMethod({}, (backup) => {
      backup.backups = [
        { area: 'laboratorio', key: 'taller-laboratorio-v1:respaldo', text: 'x'.repeat(2048) },
        { area: 'campaña', key: 'taller-campaign-v1:respaldo', text: '{"campaign":1}' },
      ];
    });
    const panel = screen.getByRole('heading', { name: 'Respaldos de seguridad' })
      .parentElement as HTMLElement;
    const items = within(panel).getAllByRole('listitem');
    expect(items[0]).toHaveTextContent(
      'laboratorio · taller-laboratorio-v1:respaldo · 2.0 KB Descargar',
    );
    expect(items[1]).toHaveTextContent('campaña · taller-campaign-v1:respaldo · 0.0 KB Descargar');
    rig.backup.backups[1] = {
      area: 'campaña',
      key: 'taller-campaign-v1:respaldo',
      text: '{"campaign":"cambió"}',
    };
    await user.click(
      screen.getByRole('button', {
        name: 'Descargar respaldo de campaña: taller-campaign-v1:respaldo',
      }),
    );
    expect(rig.backup.calls).toEqual(['readBackup taller-campaign-v1:respaldo']);
    expect(downloadJsonFile).toHaveBeenCalledWith({
      fileName: 'respaldo.json',
      text: '{"campaign":"cambió"}',
    });
    expect(rig.events).toEqual(['notify Respaldo descargado.']);
  });
});

describe('exporting and importing', () => {
  it('downloads what the feature exports and announces it, without writing', async () => {
    const user = userEvent.setup();
    const rig = openMethod();
    await user.click(screen.getByRole('button', { name: 'Exportar progreso' }));
    expect(downloadJsonFile).toHaveBeenCalledWith(rig.backup.exportedFile);
    expect(rig.events).toEqual(['notify Copia de progreso exportada.']);
  });

  it('Review Focus 5: plans the exact text of the file, applies it, announces it and empties the picker', async () => {
    const user = userEvent.setup();
    const rig = openMethod();
    const input = document.getElementById('import-file') as HTMLInputElement;
    expect(input).toHaveAttribute('accept', 'application/json,.json');
    expect(input).toHaveAttribute('aria-label', 'Importar archivo de progreso');
    await user.upload(
      input,
      new File(['  {"version":1}\n'], 'copia.json', { type: 'application/json' }),
    );
    await vi.waitFor(() =>
      expect(rig.events).toContain('notify Copia importada y combinada con tu avance actual.'),
    );
    expect(rig.backup.calls).toEqual(['planImport   {"version":1}\n', 'applyImport']);
    expect(input.value).toBe('');
  });

  it('rejects a file over 10 MB before reading it', async () => {
    const user = userEvent.setup();
    const rig = openMethod();
    const file = new File(['{}'], 'enorme.json', { type: 'application/json' });
    Object.defineProperty(file, 'size', { value: 10 * 1024 * 1024 + 1 });
    const read = vi.spyOn(file, 'text');
    await user.upload(document.getElementById('import-file') as HTMLInputElement, file);
    await vi.waitFor(() =>
      expect(rig.events).toEqual([
        'notify No se pudo importar: El archivo supera el tamaño permitido (10 MB).',
      ]),
    );
    expect(read).not.toHaveBeenCalled();
  });

  it('explains a broken JSON and empties the picker', async () => {
    const user = userEvent.setup();
    const rig = openMethod();
    rig.backup.planFailure = new SyntaxError('Unexpected end of JSON input');
    const input = document.getElementById('import-file') as HTMLInputElement;
    await user.upload(input, new File(['{'], 'roto.json'));
    await vi.waitFor(() =>
      expect(rig.events).toEqual([
        'notify No se pudo importar: el archivo no contiene JSON válido.',
      ]),
    );
    expect(input.value).toBe('');
  });

  it('explains an import that cannot be applied and empties the picker', async () => {
    const user = userEvent.setup();
    const rig = openMethod();
    rig.backup.applyFailure = new Error('No se pudo aplicar la copia.');
    const input = document.getElementById('import-file') as HTMLInputElement;
    await user.upload(input, new File(['{}'], 'copia.json'));
    await vi.waitFor(() =>
      expect(rig.events).toEqual(['notify No se pudo importar: No se pudo aplicar la copia.']),
    );
    expect(rig.backup.calls).toEqual(['planImport {}', 'applyImport']);
    expect(input.value).toBe('');
  });

  it('shows the imported notes without remounting and keeps the note status', async () => {
    const user = userEvent.setup();
    const rig = openMethod(storedRoute());
    await user.type(screen.getByRole('textbox', { name: 'La próxima vez voy a…' }), 'x');
    rig.backup.onApplyImport = () => {
      const progress = rig.store.getProgress();
      rig.store.applyImport({
        state: {
          ...progress,
          notes: { ...progress.notes, go: { learned: 'importado', next: 'x' } },
        },
        lossy: false,
      });
    };
    await user.upload(
      document.getElementById('import-file') as HTMLInputElement,
      new File(['{}'], 'copia.json'),
    );
    expect(await screen.findByDisplayValue('importado')).toBeInTheDocument();
    expect(screen.getByText(SAVED)).toBeInTheDocument();
  });
});

describe('Borrar todo, local', () => {
  it('opens the confirmation in body and closes it with «Conservar mi avance» without resetting', async () => {
    const user = userEvent.setup();
    const rig = openMethod();
    await user.click(screen.getByRole('button', { name: 'Borrar mi progreso' }));
    const dialog = screen.getByRole('dialog', { name: '¿Borrar tu progreso?' });
    expect(dialog.parentElement).toBe(document.body);
    expect(dialog).toHaveAttribute('id', 'confirm-dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Conservar mi avance' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(rig.backup.calls).toEqual([]);
    expect(rig.events).toEqual([]);
  });

  it('resets, saves, closes, shows the blank route and announces, in that order, and focuses «Borrar mi progreso»', async () => {
    const user = userEvent.setup();
    const stored = storedRoute({
      notes: { rust: { learned: '', next: '' }, go: { learned: 'de Go', next: '' } },
    });
    const rig = openMethod(stored, (backup) => {
      backup.backups = [{ area: 'campaña', key: 'taller-campaign-v1:respaldo', text: '{' }];
    });
    rig.backup.onResetAll = () => {
      rig.backup.backups = [];
      rig.events.push('resetAll');
      rig.store.reset();
    };
    const opener = screen.getByRole('button', { name: 'Borrar mi progreso' });
    await user.click(opener);
    const dialog = screen.getByRole('dialog', { name: '¿Borrar tu progreso?' });
    dialog.addEventListener('close', () => rig.events.push('close'));
    await user.type(screen.getByLabelText('Tu contraseña'), 'una contraseña larga');
    await user.click(within(dialog).getByRole('button', { name: 'Borrar todo' }));
    await vi.waitFor(() => expect(rig.events.at(-1)).toBe(`notify ${RESET_DONE}`));
    expect(rig.events).toEqual(['resetAll', `save ${ROUTE_KEY}`, 'close', `notify ${RESET_DONE}`]);
    expect(screen.getByRole('heading', { name: 'Tu cuaderno de Rust' })).toBeInTheDocument();
    expect(
      screen.getByRole('textbox', { name: 'Lo que entendí / lo que todavía me cuesta' }),
    ).toHaveValue('');
    expect(screen.queryByRole('heading', { name: 'Respaldos de seguridad' })).toBeNull();
    expect(opener).toHaveFocus();
  });

  it('announces the failure notice of the feature', async () => {
    const user = userEvent.setup();
    const rig = openMethod();
    rig.backup.resetNotice =
      'No se pudo borrar todo el progreso guardado. Recargá la página y volvé a intentarlo.';
    await user.click(screen.getByRole('button', { name: 'Borrar mi progreso' }));
    await user.type(screen.getByLabelText('Tu contraseña'), 'una contraseña larga');
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Borrar todo' }),
    );
    await vi.waitFor(() =>
      expect(rig.events.at(-1)).toBe(
        'notify No se pudo borrar todo el progreso guardado. Recargá la página y volvé a intentarlo.',
      ),
    );
  });

  it('closes the confirmation when the page unmounts', async () => {
    const user = userEvent.setup();
    const rig = openMethod();
    await user.click(screen.getByRole('button', { name: 'Borrar mi progreso' }));
    rig.unmount();
    expect(document.getElementById('confirm-dialog')).toBeNull();
  });
});
