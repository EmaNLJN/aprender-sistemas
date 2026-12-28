import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { AdminInvitation } from '../model/types';
import InvitationsTable from './InvitationsTable';

const BETO: AdminInvitation = {
  id: 5,
  email: 'beto@x.com',
  role: 'student',
  delivery: 'link',
  expiresAt: '2026-10-12T12:00:00.000Z',
  expired: false,
  sentAt: null,
  sendFailedAt: null,
  invitedBy: 'Olga Ruiz',
  createdAt: '2026-10-05T12:00:00.000Z',
};

describe('the table of invitations', () => {
  it.each([true, false])('lets act on its rows only when it is not loading: %s', async (busy) => {
    const onAction = vi.fn();
    render(
      <InvitationsTable
        titleId="t"
        invitations={[BETO]}
        busy={busy}
        mailAvailable={false}
        onAction={onAction}
      />,
    );
    const user = userEvent.setup();
    for (const name of [/Reenviar/, /Revocar/]) {
      const button = screen.getByRole('button', { name });
      expect(button).toHaveAttribute('aria-disabled', String(busy));
      await user.click(button);
    }
    expect(onAction).toHaveBeenCalledTimes(busy ? 0 : 2);
  });
});
