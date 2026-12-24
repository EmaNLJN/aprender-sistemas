import { createContext, use, type RefObject } from 'react';
import type { SignOutPhase } from '../../../features/sign-in';
import type { FailureDescription } from '../../../shared/ui/form';

export interface SignOutContextValue {
  readonly phase: SignOutPhase | null;
  readonly failure: FailureDescription | null;
  readonly waiting: boolean;
  readonly buttonRef: RefObject<HTMLButtonElement | null>;
  leave(): Promise<void>;
  forgetFailure(): void;
  reloadDocument(): void;
}

export const SignOutContext = createContext<SignOutContextValue | null>(null);

export function useSignOutContext(): SignOutContextValue {
  const value = use(SignOutContext);
  if (value === null) throw new Error('Falta SignOutContext: lo provee SignOutFlow.');
  return value;
}
