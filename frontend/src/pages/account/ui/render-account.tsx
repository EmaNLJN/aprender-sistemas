import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { vi, type Mock } from 'vitest';
import type { PublishedUser } from '../../../entities/session';
import { AccessGate, accessRequests } from '../../../features/sign-in';
import { ApiClientContext, createApiClient, type FetchLike } from '../../../shared/api/http';
import { apiErrorBodyFactory } from '../../../shared/api/http/api-error.factory';
import {
  createFakeFetch,
  type FakeReply,
  type RecordedCall,
} from '../../../shared/api/http/fake-fetch';
import { AccountContext } from '../model/account-context';

export type AccountUser = ReturnType<typeof userEvent.setup>;

export interface RenderedAccount {
  readonly user: AccountUser;
  readonly calls: readonly RecordedCall[];
  readonly reloadDocument: Mock<() => void>;
}

export interface HeldFetch {
  readonly fetch: FetchLike;
  readonly calls: readonly RecordedCall[];
  release(): void;
}

interface ErrorExtras {
  readonly errors?: Record<string, string[]>;
  readonly headers?: Readonly<Record<string, string>>;
}

export const ANA: PublishedUser = {
  id: 41,
  name: 'Ana Pérez',
  email: 'ana@x.com',
  role: 'student',
  privacyAccepted: true,
};

export function renderWithFetch(
  ui: ReactNode,
  fetch: FetchLike,
  calls: readonly RecordedCall[],
): RenderedAccount {
  const user = userEvent.setup();
  const client = createApiClient({ fetch, readCookies: () => 'XSRF-TOKEN=abc' });
  const reloadDocument = vi.fn<() => void>();
  render(
    <ApiClientContext value={client}>
      <AccessGate
        requests={accessRequests}
        setShellInert={vi.fn()}
        reloadDocument={reloadDocument}
      />
      <AccountContext value={{ account: ANA, reloadDocument }}>{ui}</AccountContext>
    </ApiClientContext>,
  );
  return { user, calls, reloadDocument };
}

export function renderWithReplies(
  ui: ReactNode,
  replies: readonly (FakeReply | 'network-error')[],
): RenderedAccount {
  const fake = createFakeFetch(replies);
  return renderWithFetch(ui, fake.fetch, fake.calls);
}

export function holdFirstReply(replies: readonly FakeReply[]): HeldFetch {
  const fake = createFakeFetch(replies);
  let release: () => void = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  let first = true;
  const fetch: FetchLike = async (path, init) => {
    if (first) {
      first = false;
      await held;
    }
    return fake.fetch(path, init);
  };
  return { fetch, calls: fake.calls, release: () => release() };
}

// Holds the answer of one path, after its request has left.
export function holdAt(path: string, replies: readonly FakeReply[]): HeldFetch {
  const fake = createFakeFetch(replies);
  let release: () => void = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  const fetch: FetchLike = async (asked, init) => {
    const reply = await fake.fetch(asked, init);
    if (asked === path) await held;
    return reply;
  };
  return { fetch, calls: fake.calls, release: () => release() };
}

export function errorReply(
  status: number,
  code: string,
  message: string,
  extras: ErrorExtras = {},
): FakeReply {
  const body = apiErrorBodyFactory.build({ message, code, errors: extras.errors });
  return { status, json: body, headers: extras.headers };
}

export async function typeInto(user: AccountUser, label: string, value: string): Promise<void> {
  await user.click(screen.getByLabelText(label));
  await user.paste(value);
}

export async function signInAgain(
  user: AccountUser,
  email: string,
  password: string,
): Promise<void> {
  await typeInto(user, 'Email', email);
  await typeInto(user, 'Contraseña', password);
  await user.click(screen.getByRole('button', { name: 'Ingresar' }));
}
