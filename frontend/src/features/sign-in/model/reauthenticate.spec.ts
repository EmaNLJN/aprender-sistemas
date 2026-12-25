import { describe, expect, it, vi } from 'vitest';
import type { PublishedUser } from '../../../entities/session';
import type { RequestSignIn } from './access-request';
import { reauthenticate } from './reauthenticate';

const ANA: PublishedUser = {
  id: 41,
  name: 'Ana Pérez',
  email: 'ana@x.com',
  role: 'student',
  privacyAccepted: true,
};

describe('reauthenticate', () => {
  it('asks for the sign-in as a dialog and goes on with the same account', async () => {
    const requestSignIn = vi.fn<RequestSignIn>(async () => ANA);
    const leaveForOtherAccount = vi.fn();
    expect(await reauthenticate(41, { requestSignIn, leaveForOtherAccount })).toBe('same-account');
    expect(requestSignIn).toHaveBeenCalledWith({ presentation: 'dialog', reason: 'expired' });
    expect(leaveForOtherAccount).not.toHaveBeenCalled();
  });

  it('reloads the document when another account signs in', async () => {
    const requestSignIn = vi.fn<RequestSignIn>(async () => ({ ...ANA, id: 77 }));
    const leaveForOtherAccount = vi.fn();
    expect(await reauthenticate(41, { requestSignIn, leaveForOtherAccount })).toBe('reloading');
    expect(leaveForOtherAccount).toHaveBeenCalledOnce();
  });
});
