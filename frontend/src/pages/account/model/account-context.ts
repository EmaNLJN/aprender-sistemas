import { createContext, use } from 'react';
import type { PublishedUser } from '../../../entities/session';

export interface AccountContextValue {
  readonly account: PublishedUser;
  reloadDocument(): void;
}

export const AccountContext = createContext<AccountContextValue | null>(null);

export function useAccountContext(): AccountContextValue {
  const value = use(AccountContext);
  if (value === null) throw new Error('Falta AccountContext: «Tu cuenta» provee la cuenta.');
  return value;
}
