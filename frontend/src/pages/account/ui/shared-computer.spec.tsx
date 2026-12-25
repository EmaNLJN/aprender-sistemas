import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { ProgressSyncContext, type ProgressSyncState } from '../../../features/progress-sync';
import { stubDialogs } from '../../../features/sign-in/ui/render-access';
import { SharedComputerContext, type SharedComputer } from '../model/shared-computer-context';
import AccountDialog from './AccountDialog';
import SignOutFlow from './SignOutFlow';
import { fakeProgressSync } from './progress-sync.fixture';
import { ANA, renderWithReplies } from './render-account';
import SharedComputerSection from './SharedComputerSection';

const OPTION = 'Estoy en una computadora compartida';
const HINT =
  'No guardamos tu progreso en este navegador: lo que no llegue al servidor se pierde al cerrar la pestaña.';
const WARNING =
  'Al activarla, borramos de este navegador lo que guardó tu cuenta, también lo que todavía no llegó al servidor, y la copia del contenido del taller.';
const BLOCKED =
  'Este navegador no deja guardar datos: el taller funciona como en una computadora compartida.';
const LEFT =
  'Listo: desde la próxima vez que abras el taller, tu progreso se guarda en este navegador.';
const FAILED = 'No pudimos activar el modo compartido. Probá de nuevo.';

function renderSection(state: Partial<ProgressSyncState>, hasLeft = false) {
  const fake = fakeProgressSync(state);
  const computer = {
    enter: vi.fn<() => Promise<void>>(async () => {
      fake.store.setState({ mode: 'shared' });
    }),
    leave: vi.fn<() => void>(),
    hasLeft: vi.fn<() => boolean>(() => hasLeft),
  } satisfies SharedComputer;
  render(
    <ProgressSyncContext value={fake.sync}>
      <SharedComputerContext value={computer}>
        <SharedComputerSection />
      </SharedComputerContext>
    </ProgressSyncContext>,
  );
  return { ...fake, computer, user: userEvent.setup() };
}

const option = () => screen.getByRole('checkbox', { name: OPTION });

beforeAll(() => {
  stubDialogs();
});

describe('«Estoy en una computadora compartida»', () => {
  it('offers nothing while the progress engine has not booted', () => {
    renderSection({ status: null });
    expect(screen.queryByRole('checkbox', { name: OPTION })).toBeNull();
  });

  it('offers nothing without the shared computer port', () => {
    const fake = fakeProgressSync();
    render(
      <ProgressSyncContext value={fake.sync}>
        <SharedComputerSection />
      </ProgressSyncContext>,
    );
    expect(screen.queryByRole('checkbox', { name: OPTION })).toBeNull();
  });

  it('offers the option unchecked, with what it means', () => {
    renderSection({ mode: 'browser' });
    expect(option()).not.toBeChecked();
    expect(option()).toHaveAccessibleDescription(HINT);
  });

  it('says what is lost before activating, and «Cancelar» clears nothing', async () => {
    const { computer, user } = renderSection({ mode: 'browser' });
    await user.click(option());
    expect(screen.getByText(WARNING)).toHaveFocus();
    expect(option()).not.toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(computer.enter).not.toHaveBeenCalled();
    expect(screen.queryByText(WARNING)).toBeNull();
    expect(option()).toHaveFocus();
  });

  it('«Activar y borrar» clears the local data of the account and marks the option', async () => {
    const { computer, user } = renderSection({ mode: 'browser' });
    await user.click(option());
    await user.click(screen.getByRole('button', { name: 'Activar y borrar' }));
    expect(computer.enter).toHaveBeenCalledOnce();
    expect(option()).toBeChecked();
    expect(option()).toHaveFocus();
    expect(screen.queryByText(WARNING)).toBeNull();
  });

  it('does not ask to activate again while the first activation runs', async () => {
    const { computer, user } = renderSection({ mode: 'browser' });
    computer.enter.mockImplementation(() => new Promise<void>(() => undefined));
    await user.click(option());
    await user.click(screen.getByRole('button', { name: 'Activar y borrar' }));
    await user.click(option());
    expect(screen.getByRole('button', { name: 'Activar y borrar' })).toBeDisabled();
    expect(computer.enter).toHaveBeenCalledOnce();
  });

  it('shows the failure and keeps the option off when the shared mode could not start', async () => {
    const { computer, user } = renderSection({ mode: 'browser' });
    computer.enter.mockRejectedValueOnce(new Error('QuotaExceededError'));
    await user.click(option());
    await user.click(screen.getByRole('button', { name: 'Activar y borrar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(FAILED);
    expect(option()).not.toBeChecked();
  });

  it('unchecking it leaves the mode from the next document', async () => {
    const { computer, user } = renderSection({ mode: 'shared' });
    expect(option()).toBeChecked();
    await user.click(option());
    expect(computer.leave).toHaveBeenCalledOnce();
    expect(screen.getByRole('status')).toHaveTextContent(LEFT);
    expect(screen.getByRole('status')).toHaveFocus();
    expect(screen.queryByRole('checkbox', { name: OPTION })).toBeNull();
  });

  it('remembers in this document that the account left the mode', () => {
    renderSection({ mode: 'shared' }, true);
    expect(screen.getByRole('status')).toHaveTextContent(LEFT);
    expect(screen.queryByRole('checkbox', { name: OPTION })).toBeNull();
  });

  it('says that the taller works as on a shared computer when the storage is blocked (FR-063)', () => {
    renderSection({ mode: 'blocked' });
    expect(screen.getByText(BLOCKED)).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: OPTION })).toBeNull();
  });

  it('is offered in «Tu cuenta», right after «Salir»', () => {
    const fake = fakeProgressSync();
    renderWithReplies(
      <ProgressSyncContext value={fake.sync}>
        <SharedComputerContext value={{ enter: vi.fn(), leave: vi.fn(), hasLeft: () => false }}>
          <SignOutFlow
            userId={41}
            reloadDocument={vi.fn()}
            onFailed={vi.fn()}
            focusWithoutButton={vi.fn()}
          >
            <AccountDialog
              account={ANA}
              administers={false}
              onClose={vi.fn()}
              reloadDocument={vi.fn()}
            />
          </SignOutFlow>
        </SharedComputerContext>
      </ProgressSyncContext>,
      [],
    );
    const signOut = screen.getByRole('button', { name: 'Salir' });
    expect(signOut.compareDocumentPosition(option())).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });
});
