import { createContext, use } from 'react';
import type { ProgressSync } from '../model/types';

export const ProgressSyncContext = createContext<ProgressSync | null>(null);

export function useProgressSync(): ProgressSync | null {
  return use(ProgressSyncContext);
}
