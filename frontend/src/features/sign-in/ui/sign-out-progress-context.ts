import { createContext, use } from 'react';
import type { SignOutProgress } from '../model/sign-out';

export const SignOutProgressContext = createContext<SignOutProgress | null>(null);

export function useSignOutProgress(): SignOutProgress | null {
  return use(SignOutProgressContext);
}
