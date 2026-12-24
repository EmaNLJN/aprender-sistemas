import { createContext, useContext } from 'react';

export interface SharedComputer {
  enter(): Promise<void>;
  leave(): void;
  hasLeft(): boolean;
}

export const SharedComputerContext = createContext<SharedComputer | null>(null);

export function useSharedComputer(): SharedComputer | null {
  return useContext(SharedComputerContext);
}
