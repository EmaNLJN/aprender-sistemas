import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { PublishedUser } from '../../../entities/session';
import { AccountContext, useAccountContext } from './account-context';

const ANA: PublishedUser = {
  id: 41,
  name: 'Ana Pérez',
  email: 'ana@x.com',
  role: 'student',
  privacyAccepted: true,
};

const Probe = () => <p>{useAccountContext().account.email}</p>;

describe('the account context', () => {
  it('gives the account of «Tu cuenta» to whoever reads it', () => {
    render(
      <AccountContext value={{ account: ANA, reloadDocument: vi.fn() }}>
        <Probe />
      </AccountContext>,
    );
    expect(screen.getByText('ana@x.com')).toBeInTheDocument();
  });

  it('fails loudly without «Tu cuenta» around', () => {
    const silenced = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Probe />)).toThrow('Falta AccountContext: «Tu cuenta» provee la cuenta.');
    silenced.mockRestore();
  });
});
