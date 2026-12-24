import { createContext } from 'react';
import type { PublishedUser } from '../../../entities/session';

export interface AccountContextValue {
  readonly account: PublishedUser;
  reloadDocument(): void;
}

export const AccountContext = createContext<AccountContextValue | null>(null);

export const useAccountContext: () => AccountContextValue = () => {
  throw new Error('not implemented');
};
