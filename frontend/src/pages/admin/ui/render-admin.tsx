import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { sessionStore, type PublishedUser } from '../../../entities/session';
import { ApiClientContext, createApiClient, type FetchLike } from '../../../shared/api/http';
import {
  createFakeFetch,
  type FakeReply,
  type RecordedCall,
} from '../../../shared/api/http/fake-fetch';

export const OLGA: PublishedUser = {
  id: 1,
  name: 'Olga Ruiz',
  email: 'olga@x.com',
  role: 'admin',
  privacyAccepted: true,
};

export type AdminUserEvent = ReturnType<typeof userEvent.setup>;

export interface RenderedAdmin {
  readonly user: AdminUserEvent;
  readonly calls: readonly RecordedCall[];
}

export function stubDialogs(): void {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
}

export function signInAs(user: PublishedUser = OLGA): void {
  sessionStore.setState({
    status: 'signed-in',
    user,
    features: { passwordReset: false, registration: false },
    contentVersion: null,
  });
}

export function signInWithMail(user: PublishedUser = OLGA): void {
  sessionStore.setState({
    status: 'signed-in',
    user,
    features: { passwordReset: true, registration: false },
    contentVersion: null,
  });
}

export function renderWithFetch(element: ReactElement, fetch: FetchLike): AdminUserEvent {
  const user = userEvent.setup();
  const client = createApiClient({ fetch, readCookies: () => 'XSRF-TOKEN=abc' });
  render(<ApiClientContext value={client}>{element}</ApiClientContext>);
  return user;
}

export function renderAdmin(
  element: ReactElement,
  replies: readonly (FakeReply | 'network-error')[],
): RenderedAdmin {
  const fake = createFakeFetch(replies);
  return { user: renderWithFetch(element, fake.fetch), calls: fake.calls };
}

export function pathsOf(calls: readonly RecordedCall[]): string[] {
  return calls.map((call) => `${call.method} ${call.path}`);
}
